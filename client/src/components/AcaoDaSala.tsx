import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { AcoesDebate } from '../hooks/useDebate';
import { obterNomeSalvo, salvarNome } from '../services/identidade';
import type { Debate, MinhaVisao, Posicao } from '../types/debate';
import type { Resposta } from '../types/socket-events';
import { LIMITE_NOME, LIMITE_TEXTO, NOME_POSICAO, POSICOES } from '../textos';

interface Props {
  debate: Debate;
  voce: MinhaVisao;
  acoes: AcoesDebate;
  conectado: boolean;
}

/** Rodapé da sala: mostra só o que esta pessoa pode fazer agora. */
export default function AcaoDaSala({ debate, voce, acoes, conectado }: Props) {
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const bloqueado = enviando || !conectado;

  const executar = async (acao: () => Promise<Resposta>): Promise<boolean> => {
    setEnviando(true);
    setErro('');
    const resposta = await acao();
    setEnviando(false);
    if (!resposta.ok) setErro(resposta.erro);
    return resposta.ok;
  };

  const participa = voce.papel === 'participante';

  return (
    <section className="sala-acao" aria-label="Sua vez de agir">
      {debate.status === 'aguardando' &&
        (participa ? (
          <Inicio debate={debate} bloqueado={bloqueado} aoIniciar={() => executar(acoes.iniciar)} />
        ) : (
          <EscolhaPosicao
            debate={debate}
            bloqueado={bloqueado}
            aoOcupar={(nome, posicao) => executar(() => acoes.ocupar(nome, posicao))}
          />
        ))}

      {debate.status === 'em_andamento' &&
        (participa ? (
          <Tribuna
            minhaVez={debate.turno === voce.posicao}
            bloqueado={bloqueado}
            aoEnviar={(texto) => executar(() => acoes.argumentar(texto))}
          />
        ) : (
          <p className="sala-aviso">Você está na plateia. A votação abre ao fim das rodadas.</p>
        ))}

      {debate.status === 'votacao' && (
        <Votacao
          debate={debate}
          voce={voce}
          bloqueado={bloqueado}
          aoVotar={(posicao) => executar(() => acoes.votar(posicao))}
        />
      )}

      {debate.status === 'finalizado' && (
        <Link className="retro-button retro-button-primary" to="/debate">
          Voltar ao saguão
        </Link>
      )}

      {erro && (
        <p className="arena-erro" role="alert">
          {erro}
        </p>
      )}
    </section>
  );
}

function Inicio({ debate, bloqueado, aoIniciar }: {
  debate: Debate;
  bloqueado: boolean;
  aoIniciar: () => void;
}) {
  const { tese, antitese } = debate.participantes;
  const pronto = Boolean(tese?.conectado && antitese?.conectado);

  return (
    <>
      <p className="sala-aviso">
        {pronto
          ? 'Os dois lados estão prontos. A Tese abre o debate.'
          : 'Aguardando um oponente. Envie o convite para alguém.'}
      </p>
      <button
        type="button"
        className="retro-button retro-button-primary"
        disabled={bloqueado || !pronto}
        onClick={aoIniciar}
      >
        Iniciar debate
      </button>
    </>
  );
}

function EscolhaPosicao({ debate, bloqueado, aoOcupar }: {
  debate: Debate;
  bloqueado: boolean;
  aoOcupar: (nome: string, posicao: Posicao) => void;
}) {
  const [nome, setNome] = useState(obterNomeSalvo);
  const livres = POSICOES.filter((posicao) => !debate.participantes[posicao]);

  if (livres.length === 0) {
    return <p className="sala-aviso">Posições ocupadas. O debate vai começar em instantes.</p>;
  }

  return (
    <div className="sala-escolha">
      <label className="arena-campo">
        <span>Seu nome</span>
        <input
          value={nome}
          maxLength={LIMITE_NOME}
          autoComplete="nickname"
          placeholder="Como quer ser anunciado?"
          onChange={(evento) => setNome(evento.target.value)}
        />
      </label>
      {livres.map((posicao) => (
        <button
          key={posicao}
          type="button"
          className={`retro-button botao-${posicao}`}
          disabled={bloqueado || nome.trim().length < 2}
          onClick={() => {
            salvarNome(nome.trim());
            aoOcupar(nome.trim(), posicao);
          }}
        >
          Defender a {NOME_POSICAO[posicao]}
        </button>
      ))}
      <p className="sala-aviso">Ou fique na plateia e vote no final.</p>
    </div>
  );
}

function Tribuna({ minhaVez, bloqueado, aoEnviar }: {
  minhaVez: boolean;
  bloqueado: boolean;
  aoEnviar: (texto: string) => Promise<boolean>;
}) {
  // O rascunho continua editável fora do turno: dá para preparar a réplica.
  const [texto, setTexto] = useState('');
  const podeEnviar = minhaVez && !bloqueado && texto.trim() !== '';

  const enviar = async (evento?: FormEvent) => {
    evento?.preventDefault();
    if (podeEnviar && (await aoEnviar(texto.trim()))) setTexto('');
  };

  return (
    <form className="sala-tribuna" onSubmit={enviar}>
      <label className="arena-campo">
        <span>{minhaVez ? 'Sua vez de falar' : 'Vez do oponente: prepare sua réplica'}</span>
        <textarea
          rows={3}
          value={texto}
          maxLength={LIMITE_TEXTO}
          placeholder="Redija seu argumento…"
          onChange={(evento) => setTexto(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key === 'Enter' && !evento.shiftKey && !evento.nativeEvent.isComposing) {
              evento.preventDefault();
              void enviar();
            }
          }}
        />
        <small>
          {texto.length}/{LIMITE_TEXTO} · Enter envia, Shift + Enter quebra a linha
        </small>
      </label>
      <button type="submit" className="retro-button retro-button-primary" disabled={!podeEnviar}>
        Argumentar
      </button>
    </form>
  );
}

function Votacao({ debate, voce, bloqueado, aoVotar }: {
  debate: Debate;
  voce: MinhaVisao;
  bloqueado: boolean;
  aoVotar: (posicao: Posicao) => void;
}) {
  const votos = `${debate.totalVotos} ${debate.totalVotos === 1 ? 'voto registrado' : 'votos registrados'}`;

  if (voce.papel === 'participante') {
    return <p className="sala-aviso">A plateia está deliberando. {votos}.</p>;
  }
  if (voce.voto) {
    return <p className="sala-aviso">Você votou na {NOME_POSICAO[voce.voto]}. {votos}.</p>;
  }
  return (
    <>
      <p className="sala-aviso">Quem argumentou melhor?</p>
      <div className="sala-votos">
        {POSICOES.map((posicao) => (
          <button
            key={posicao}
            type="button"
            className={`retro-button botao-${posicao}`}
            disabled={bloqueado}
            onClick={() => aoVotar(posicao)}
          >
            {NOME_POSICAO[posicao]} · {debate.participantes[posicao]?.nome}
          </button>
        ))}
      </div>
    </>
  );
}
