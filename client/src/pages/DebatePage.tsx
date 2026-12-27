import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AcaoDaSala from '../components/AcaoDaSala';
import CabecalhoArena from '../components/CabecalhoArena';
import { useConexao } from '../hooks/useConexao';
import { useCronometro } from '../hooks/useCronometro';
import { useDebate } from '../hooks/useDebate';
import { NOME_POSICAO, NOME_STATUS } from '../textos';
import type { Debate, MinhaVisao, Posicao, ResultadoDebate } from '../types/debate';
import './HomePage.css';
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
    if (emJogo) {
      if (!window.confirm('Abandonar agora dá a vitória ao oponente. Sair mesmo assim?')) return;
    }
    await acoes.abandonar();
    navegar('/debate');
  };

  return (
    <div className="arena-pagina arena-pagina-sala">
      <CabecalhoArena>
        <Convite debateId={debate.id} />
        <button type="button" className="arena-botao-simples" onClick={sair}>
          {emJogo ? 'Abandonar' : 'Sair'}
        </button>
      </CabecalhoArena>

      <main className="sala">
        <div className="sala-tema">
          <span className={`arena-selo arena-selo-${debate.status}`}>{NOME_STATUS[debate.status]}</span>
          <h1>{debate.tema}</h1>
        </div>

        <Placar debate={debate} voce={voce} prazo={prazo} />
        <Historico debate={debate} />
        <AcaoDaSala debate={debate} voce={voce} acoes={acoes} conectado={conectado} />
      </main>
    </div>
  );
}

function Convite({ debateId }: { debateId: string }) {
  const [copiado, setCopiado] = useState(false);

  const copiar = async () => {
    const link = `${window.location.origin}/debate/${debateId}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2_000);
    } catch {
      window.prompt('Copie o convite:', link);
    }
  };

  return (
    <button type="button" className="arena-convite" onClick={copiar} title="Copiar link da sala">
      <span className="arena-codigo">{debateId}</span>
      <span aria-live="polite">{copiado ? 'Copiado!' : 'Copiar convite'}</span>
    </button>
  );
}

function Placar({ debate, voce, prazo }: {
  debate: Debate;
  voce: MinhaVisao;
  prazo: number | null;
}) {
  const segundos = useCronometro(prazo);

  return (
    <div className="placar">
      <Lado posicao="tese" debate={debate} voce={voce} />
      <div className="placar-centro">
        <span>{debate.rodadaAtual > 0 ? `Rodada ${debate.rodadaAtual}/${debate.totalRodadas}` : `${debate.totalRodadas} rodada${debate.totalRodadas > 1 ? 's' : ''}`}</span>
        <strong className={segundos !== null && segundos <= 10 ? 'placar-urgente' : undefined}>
          {segundos === null ? 'VS' : formatarTempo(segundos)}
        </strong>
        <span>{debate.totalEspectadores} na plateia</span>
      </div>
      <Lado posicao="antitese" debate={debate} voce={voce} />
    </div>
  );
}

function Lado({ posicao, debate, voce }: { posicao: Posicao; debate: Debate; voce: MinhaVisao }) {
  const orador = debate.participantes[posicao];
  const naVez = debate.turno === posicao;

  let situacao = '';
  if (orador && !orador.conectado && debate.status !== 'finalizado') situacao = 'Reconectando…';
  else if (naVez) situacao = 'Com a palavra';
  else if (debate.resultado?.vencedor === posicao) situacao = 'Venceu';

  return (
    <div className={`placar-lado placar-${posicao}${naVez ? ' placar-na-vez' : ''}`}>
      <span>{NOME_POSICAO[posicao]}{voce.posicao === posicao && ' · você'}</span>
      <strong>{orador?.nome ?? 'Vaga aberta'}</strong>
      <small>{situacao || '\u00A0'}</small>
    </div>
  );
}

function Historico({ debate }: { debate: Debate }) {
  const fimRef = useRef<HTMLDivElement>(null);
  const total = debate.argumentos.length;

  useEffect(() => {
    if (total > 0) fimRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [total, debate.status]);

  return (
    <section className="historico" role="log" aria-label="Argumentos">
      {total === 0 && !debate.resultado && (
        <p className="sala-aviso historico-vazio">O salão repousa em silêncio.</p>
      )}

      {debate.argumentos.map((argumento) => (
        <article key={argumento.id} className={`argumento argumento-${argumento.posicao} argumento-entrar`}>
          <header>
            {NOME_POSICAO[argumento.posicao]} · Rodada {argumento.rodada}
            <strong>{argumento.autor}</strong>
          </header>
          <p>{argumento.conteudo}</p>
        </article>
      ))}

      {debate.resultado && <Veredito debate={debate} resultado={debate.resultado} />}
      <div ref={fimRef} />
    </section>
  );
}

function Veredito({ debate, resultado }: { debate: Debate; resultado: ResultadoDebate }) {
  const { vencedor, motivo, votos } = resultado;
  const nome = vencedor && debate.participantes[vencedor]?.nome;

  let explicacao = `Tese ${votos.tese} × ${votos.antitese} Antítese`;
  if (motivo === 'abandono') explicacao = 'O oponente abandonou a arena.';
  if (motivo === 'sem_votos') explicacao = 'Nenhum voto foi registrado.';

  return (
    <div className="veredito">
      <span>Veredito</span>
      <h2>
        {vencedor
          ? `${nome} vence pela ${NOME_POSICAO[vencedor]}`
          : motivo === 'votos' ? 'Empate' : 'Sem vencedor'}
      </h2>
      <p>{explicacao}</p>
    </div>
  );
}

function formatarTempo(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  return `${String(minutos).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;
}
