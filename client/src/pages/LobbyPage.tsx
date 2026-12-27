import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import CabecalhoArena from '../components/CabecalhoArena';
import OpcoesEmLinha from '../components/OpcoesEmLinha';
import { useConexao } from '../hooks/useConexao';
import { useSalas } from '../hooks/useSalas';
import { obterNomeSalvo, salvarNome } from '../services/identidade';
import { aguardar, pedido } from '../services/socket';
import {
  LIMITE_NOME,
  LIMITE_TEMA,
  NOME_POSICAO,
  NOME_STATUS,
  OPCOES_RODADAS,
  OPCOES_SEGUNDOS,
  POSICOES,
  TEMAS,
  emMinutos,
} from '../textos';
import type { Posicao, SalaResumo } from '../types/debate';
import './Arena.css';

export default function LobbyPage() {
  return (
    <div className="arena-pagina">
      <CabecalhoArena />
      <main className="saguao">
        <h1>Saguão da arena</h1>
        <div className="saguao-colunas">
          <NovoDebate />
          <div className="saguao-lateral">
            <EntrarPorCodigo />
            <SalasAbertas />
          </div>
        </div>
      </main>
    </div>
  );
}

function NovoDebate() {
  const navegar = useNavigate();
  const conectado = useConexao();
  const [busca] = useSearchParams();
  const [tema, setTema] = useState(() => (busca.get('tema') ?? '').slice(0, LIMITE_TEMA));
  const [nome, setNome] = useState(obterNomeSalvo);
  const [posicao, setPosicao] = useState<Posicao>('tese');
  const [totalRodadas, setTotalRodadas] = useState(3);
  const [segundosPorTurno, setSegundosPorTurno] = useState(120);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const sortearTema = () => {
    const outros = TEMAS.filter((opcao) => opcao !== tema);
    setTema(outros[Math.floor(Math.random() * outros.length)]);
  };

  const criar = async (evento: FormEvent) => {
    evento.preventDefault();
    setEnviando(true);
    setErro('');
    salvarNome(nome.trim());
    const resposta = await aguardar(
      pedido().emitWithAck('criar_debate', {
        tema, nome, posicao, totalRodadas, segundosPorTurno,
      }),
    );
    setEnviando(false);
    if (resposta.ok) navegar(`/debate/${resposta.debateId}`);
    else setErro(resposta.erro);
  };

  return (
    <form className="arena-cartao" onSubmit={criar}>
      <h2>Criar um debate</h2>

      <div className="arena-campo">
        <div className="arena-campo-topo">
          <label htmlFor="tema">Tema</label>
          <button type="button" className="arena-botao-texto" onClick={sortearTema}>Sortear</button>
        </div>
        <input
          id="tema"
          required
          minLength={5}
          maxLength={LIMITE_TEMA}
          value={tema}
          placeholder="Uma pergunta que divida opiniões"
          onChange={(evento) => setTema(evento.target.value)}
        />
      </div>

      <label className="arena-campo">
        <span>Seu nome</span>
        <input
          required
          minLength={2}
          maxLength={LIMITE_NOME}
          autoComplete="nickname"
          value={nome}
          placeholder="Como quer ser anunciado?"
          onChange={(evento) => setNome(evento.target.value)}
        />
      </label>

      <fieldset className="arena-posicoes">
        <legend>Sua posição</legend>
        {POSICOES.map((opcao) => (
          <label key={opcao} className={`arena-posicao arena-posicao-${opcao}`}>
            <input
              type="radio"
              name="posicao"
              checked={posicao === opcao}
              onChange={() => setPosicao(opcao)}
            />
            <strong>{NOME_POSICAO[opcao]}</strong>
            <small>{opcao === 'tese' ? 'Defende o tema e fala primeiro' : 'Contesta e fala por último'}</small>
          </label>
        ))}
      </fieldset>

      <div className="arena-linha">
        <OpcoesEmLinha
          nome="rodadas"
          legenda="Rodadas"
          opcoes={OPCOES_RODADAS}
          valor={totalRodadas}
          aoMudar={setTotalRodadas}
        />
        <OpcoesEmLinha
          nome="tempo"
          legenda="Tempo por turno"
          opcoes={OPCOES_SEGUNDOS}
          valor={segundosPorTurno}
          formatar={emMinutos}
          aoMudar={setSegundosPorTurno}
        />
      </div>

      {erro && <p className="arena-erro" role="alert">{erro}</p>}

      <button
        type="submit"
        className="retro-button retro-button-primary"
        disabled={!conectado || enviando}
      >
        Abrir a sala
      </button>
      {!conectado && (
        <p className="sala-aviso">Conectando ao servidor. A primeira visita pode levar cerca de um minuto.</p>
      )}
    </form>
  );
}

function EntrarPorCodigo() {
  const navegar = useNavigate();
  const [codigo, setCodigo] = useState('');

  return (
    <form
      className="arena-cartao"
      onSubmit={(evento) => {
        evento.preventDefault();
        navegar(`/debate/${codigo.trim().toUpperCase()}`);
      }}
    >
      <h2>Entrar com código</h2>
      <div className="arena-linha">
        <label className="arena-campo">
          <span>Código da sala</span>
          <input
            required
            pattern="\s*[A-Za-z0-9]{6}\s*"
            title="6 letras ou números"
            className="arena-codigo"
            value={codigo}
            autoComplete="off"
            placeholder="ABC234"
            onChange={(evento) => setCodigo(evento.target.value)}
          />
        </label>
        <button type="submit" className="retro-button retro-button-secondary">Entrar</button>
      </div>
    </form>
  );
}

function SalasAbertas() {
  const salas = useSalas();

  return (
    <section className="arena-cartao" aria-label="Salas abertas">
      <h2>Salas abertas</h2>
      {salas === null && <p className="sala-aviso">Procurando debates…</p>}
      {salas?.length === 0 && <p className="sala-aviso">Nenhum debate aberto. Crie o primeiro.</p>}
      <ul className="saguao-salas">
        {salas?.map((sala) => (
          <li key={sala.id}>
            <LinhaDaSala sala={sala} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function LinhaDaSala({ sala }: { sala: SalaResumo }) {
  const vaga = sala.status === 'aguardando' ? POSICOES.find((posicao) => !sala[posicao]) : undefined;

  return (
    <Link to={`/debate/${sala.id}`}>
      <strong>{sala.tema}</strong>
      <span className={`arena-selo arena-selo-${sala.status}`}>{NOME_STATUS[sala.status]}</span>
      <small>
        {POSICOES.map((posicao) => (
          <span key={posicao} className={`saguao-orador saguao-orador-${posicao}`}>
            {sala[posicao] ?? 'Vaga aberta'}
          </span>
        ))}
        <span>{sala.totalEspectadores} na plateia</span>
      </small>
      <span className="saguao-convite">{vaga ? `Defender a ${NOME_POSICAO[vaga]}` : 'Assistir'}</span>
    </Link>
  );
}
