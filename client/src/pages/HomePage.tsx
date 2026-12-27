import { Link } from 'react-router-dom';
import Argumentos from '../components/Argumentos';
import Placar from '../components/Placar';
import Veredito from '../components/Veredito';
import { useSalas } from '../hooks/useSalas';
import { TEMAS } from '../textos';
import type { Debate, ResultadoDebate } from '../types/debate';
import './Arena.css';
import './HomePage.css';

const RESULTADO: ResultadoDebate = {
  vencedor: 'antitese', motivo: 'votos', votos: { tese: 5, antitese: 7 },
};

// O exemplo usa os mesmos componentes da sala: o visitante vê o produto, não um desenho dele.
const EXEMPLO: Debate = {
  id: 'AGRA22',
  tema: 'A tecnologia amplia a liberdade?',
  status: 'finalizado',
  participantes: {
    tese: { nome: 'Marcus', conectado: true },
    antitese: { nome: 'Helena', conectado: true },
  },
  totalEspectadores: 12,
  argumentos: [
    {
      id: '1', autor: 'Marcus', posicao: 'tese', rodada: 1, criadoEm: 0,
      conteudo: 'Quem vivia longe de uma biblioteca hoje leva milhares de livros no bolso.',
    },
    {
      id: '2', autor: 'Helena', posicao: 'antitese', rodada: 1, criadoEm: 0,
      conteudo: 'E um algoritmo decide qual deles aparece primeiro. Isso é escolher?',
    },
  ],
  totalRodadas: 1,
  segundosPorTurno: 60,
  rodadaAtual: 1,
  turno: null,
  restanteMs: null,
  totalVotos: 12,
  resultado: RESULTADO,
};

export default function HomePage() {
  return (
    <div className="home-page">
      <header className="home-header">
        <Link className="agora-logo" to="/">ÁGORA</Link>
        <nav className="home-navigation" aria-label="Navegação principal">
          <a href="#como-funciona">Como funciona</a>
          <Link className="home-header-button" to="/debate">Entrar</Link>
        </nav>
      </header>

      <main>
        <section className="home-hero">
          <div>
            <EstadoDaArena />
            <h1>
              Defenda sua tese.
              <br />
              Conquiste a plateia.
            </h1>
            <p className="home-description">
              Dois oradores, lados opostos e o relógio correndo. Cada um argumenta
              na sua vez, e quem assiste decide quem convenceu.
            </p>
            <div className="home-actions">
              <Link className="retro-button retro-button-primary" to="/debate">Entrar na arena</Link>
              <a className="retro-button retro-button-secondary" href="#como-funciona">Como funciona</a>
            </div>
          </div>

          <figure className="home-exemplo">
            <figcaption>Exemplo de debate</figcaption>
            <p className="home-exemplo-tema">{EXEMPLO.tema}</p>
            <Placar debate={EXEMPLO} minhaPosicao={null} prazo={null} />
            <div className="home-exemplo-falas">
              <Argumentos debate={EXEMPLO} />
              <Veredito debate={EXEMPLO} resultado={RESULTADO} />
            </div>
          </figure>
        </section>

        <section id="como-funciona" className="home-manual">
          <h2>Como funciona</h2>
          <ol className="home-passos">
            <li>
              <span className="home-numero" aria-hidden="true">I</span>
              <h3>Abra uma sala</h3>
              <p>Proponha um tema, escolha um lado e envie o convite. São 1, 3 ou 5 rodadas, sem cadastro.</p>
            </li>
            <li>
              <span className="home-numero" aria-hidden="true">II</span>
              <h3>Fale na sua vez</h3>
              <p>A Tese abre, a Antítese responde. Um argumento por turno, e quem deixa o tempo acabar perde a vez.</p>
            </li>
            <li>
              <span className="home-numero" aria-hidden="true">III</span>
              <h3>Ouça o veredito</h3>
              <p>A plateia tem um minuto para votar em quem argumentou melhor. Os oradores não votam.</p>
            </li>
          </ol>
        </section>

        <section className="home-temas">
          <h2>A palavra é sua arma.</h2>
          <p>Escolha um tema e abra a sala com ele.</p>
          <ul>
            {TEMAS.slice(0, 4).map((tema) => (
              <li key={tema}>
                <Link to={`/debate?tema=${encodeURIComponent(tema)}`}>{tema}</Link>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="home-footer">
        <strong>ÁGORA</strong>
        <span>Um espaço para discordar com inteligência.</span>
      </footer>
    </div>
  );
}

function EstadoDaArena() {
  const salas = useSalas();

  let texto = 'Abrindo a arena…';
  if (salas) {
    texto = 'Arena aberta';
    if (salas.length === 1) texto = '1 sala aberta agora';
    if (salas.length > 1) texto = `${salas.length} salas abertas agora`;
  }

  return (
    <Link className="home-estado" to="/debate">
      <span aria-hidden="true" className={salas ? 'arena-luz arena-luz-acesa' : 'arena-luz'} />
      {texto}
    </Link>
  );
}
