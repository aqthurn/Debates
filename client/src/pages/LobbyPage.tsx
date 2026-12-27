import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CabecalhoArena from '../components/CabecalhoArena';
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
} from '../textos';
import type { Posicao } from '../types/debate';
import './HomePage.css';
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
  const [tema, setTema] = useState('');
  const [nome, setNome] = useState(obterNomeSalvo);
  const [posicao, setPosicao] = useState<Posicao>('tese');
  const [totalRodadas, setTotalRodadas] = useState(3);
  const [segundosPorTurno, setSegundosPorTurno] = useState(120);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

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

      <label className="arena-campo">
        <span>Tema</span>
        <input
          required
          minLength={5}
          maxLength={LIMITE_TEMA}
          value={tema}
          placeholder="A tecnologia amplia a liberdade?"
          onChange={(evento) => setTema(evento.target.value)}
        />
      </label>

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
        <label className="arena-campo">
          <span>Rodadas</span>
          <select value={totalRodadas} onChange={(e) => setTotalRodadas(Number(e.target.value))}>
            {OPCOES_RODADAS.map((opcao) => (
              <option key={opcao} value={opcao}>{opcao}</option>
            ))}
          </select>
        </label>
        <label className="arena-campo">
          <span>Tempo por turno</span>
          <select value={segundosPorTurno} onChange={(e) => setSegundosPorTurno(Number(e.target.value))}>
            {OPCOES_SEGUNDOS.map((opcao) => (
              <option key={opcao} value={opcao}>{opcao / 60} min</option>
            ))}
          </select>
        </label>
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
            <Link to={`/debate/${sala.id}`}>
              <span className={`arena-selo arena-selo-${sala.status}`}>{NOME_STATUS[sala.status]}</span>
              <strong>{sala.tema}</strong>
              <small>
                {sala.tese ?? 'vaga aberta'} × {sala.antitese ?? 'vaga aberta'} · {sala.totalEspectadores} na plateia
              </small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
