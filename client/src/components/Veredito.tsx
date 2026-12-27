import { NOME_POSICAO, POSICOES } from '../textos';
import type { Debate, ResultadoDebate } from '../types/debate';

export default function Veredito({ debate, resultado }: { debate: Debate; resultado: ResultadoDebate }) {
  const { vencedor, motivo, votos } = resultado;
  const nome = vencedor && debate.participantes[vencedor]?.nome;

  let titulo = motivo === 'votos' ? 'Empate' : 'Sem vencedor';
  if (vencedor) titulo = `${nome} vence pela ${NOME_POSICAO[vencedor]}`;

  return (
    <section className={`veredito${vencedor ? ` veredito-${vencedor}` : ''}`} aria-label="Veredito">
      <span className="veredito-selo">Veredito</span>
      <h2>{titulo}</h2>

      {motivo === 'abandono' && <p>O oponente abandonou a arena.</p>}
      {motivo === 'sem_votos' && <p>Nenhum voto foi registrado.</p>}
      {motivo === 'votos' && (
        <div className="urna">
          <div className="urna-barra" aria-hidden="true">
            {POSICOES.map((posicao) => (
              <span key={posicao} className={`urna-${posicao}`} style={{ flexGrow: votos[posicao] }} />
            ))}
          </div>
          {POSICOES.map((posicao) => (
            <span key={posicao}>
              {NOME_POSICAO[posicao]}: {votos[posicao]} {votos[posicao] === 1 ? 'voto' : 'votos'}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
