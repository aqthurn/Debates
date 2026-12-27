import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AcaoDaSala from '../components/AcaoDaSala';
import Argumentos from '../components/Argumentos';
import CabecalhoArena from '../components/CabecalhoArena';
import CartazDeEspera from '../components/CartazDeEspera';
import DialogoAbandono from '../components/DialogoAbandono';
import Placar from '../components/Placar';
import Veredito from '../components/Veredito';
import { useConexao } from '../hooks/useConexao';
import { useConvite } from '../hooks/useConvite';
import { useDebate } from '../hooks/useDebate';
import { NOME_STATUS } from '../textos';
import type { Debate, MinhaVisao } from '../types/debate';
import './Arena.css';

export default function DebatePage() {
  const { debateId = '' } = useParams();
  const id = debateId.toUpperCase();
  // A key recria a sala do zero ao trocar de código, sem estado da anterior.
  return <Sala key={id} debateId={id} />;
}

function Sala({ debateId }: { debateId: string }) {
  const navegar = useNavigate();
  const conectado = useConexao();
  const { debate, prazo, voce, erroEntrada, acoes } = useDebate(debateId);
  const [confirmando, setConfirmando] = useState(false);
  useTituloDaAba(debate, voce);

  if (erroEntrada) {
    return (
      <div className="arena-pagina">
        <CabecalhoArena />
        <main className="sala-vazia">
          <h1>Sala indisponível</h1>
          <p>{erroEntrada}</p>
          <Link className="retro-button retro-button-primary" to="/debate">Voltar ao saguão</Link>
        </main>
      </div>
    );
  }

  if (!debate || !voce) {
    return (
      <div className="arena-pagina">
        <CabecalhoArena />
        <main className="sala-vazia">
          <p>Abrindo a sala…</p>
        </main>
      </div>
    );
  }

  const emJogo = voce.papel === 'participante' && debate.status === 'em_andamento';

  const sair = async () => {
    await acoes.abandonar();
    navegar('/debate');
  };

  return (
    <div className="arena-pagina arena-pagina-sala">
      <CabecalhoArena>
        {/* Antes do início, o convite fica em destaque no cartaz. */}
        {debate.status !== 'aguardando' && <Convite debateId={debate.id} />}
        <button
          type="button"
          className="arena-botao-simples"
          onClick={emJogo ? () => setConfirmando(true) : sair}
        >
          {emJogo ? 'Abandonar' : 'Sair'}
        </button>
      </CabecalhoArena>

      <main className="sala">
        <div className="sala-tema">
          <span className={`arena-selo arena-selo-${debate.status}`}>{NOME_STATUS[debate.status]}</span>
          <h1>{debate.tema}</h1>
        </div>

        <Placar debate={debate} minhaPosicao={voce.posicao} prazo={prazo} />
        <Historico debate={debate} participa={voce.papel === 'participante'} />
        <AcaoDaSala debate={debate} voce={voce} acoes={acoes} conectado={conectado} />
      </main>

      {/* O debate pode acabar com o diálogo aberto; aí não há mais o que abandonar. */}
      <DialogoAbandono
        aberto={confirmando && emJogo}
        aoCancelar={() => setConfirmando(false)}
        aoConfirmar={sair}
      />
    </div>
  );
}

/** Quem está em outra aba percebe pelo título que chegou a hora de agir. */
function useTituloDaAba(debate: Debate | null, voce: MinhaVisao | null): void {
  let aviso = '';
  if (debate && voce) {
    if (debate.turno && debate.turno === voce.posicao) aviso = 'Sua vez';
    else if (debate.status === 'votacao' && voce.papel === 'espectador' && !voce.voto) aviso = 'Vote agora';
  }
  const titulo = [aviso, debate?.tema, 'Ágora'].filter(Boolean).join(' · ');

  useEffect(() => {
    const anterior = document.title;
    document.title = titulo;
    return () => { document.title = anterior; };
  }, [titulo]);
}

function Convite({ debateId }: { debateId: string }) {
  const { copiado, copiar } = useConvite(debateId);

  return (
    <button type="button" className="arena-convite" onClick={copiar} title="Copiar link da sala">
      <span className="arena-codigo">{debateId}</span>
      <span aria-live="polite">{copiado ? 'Copiado!' : 'Copiar convite'}</span>
    </button>
  );
}

function Historico({ debate, participa }: { debate: Debate; participa: boolean }) {
  const fimRef = useRef<HTMLDivElement>(null);
  const { status, turno, rodadaAtual } = debate;

  // Todo turno encerrado acrescenta algo ao fim da lista, mesmo sem argumento.
  useEffect(() => {
    if (rodadaAtual > 0) fimRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [status, turno, rodadaAtual]);

  const ninguemFalou = status === 'em_andamento' && rodadaAtual === 1 && turno === 'tese';

  return (
    <div className="historico" role="log" aria-label="Argumentos">
      {status === 'aguardando' && <CartazDeEspera debate={debate} participa={participa} />}
      {ninguemFalou && (
        <p className="sala-aviso historico-vazio">{debate.participantes.tese?.nome} abre o debate.</p>
      )}
      <Argumentos debate={debate} />
      {debate.resultado && <Veredito debate={debate} resultado={debate.resultado} />}
      <div ref={fimRef} />
    </div>
  );
}
