import { useConvite } from '../hooks/useConvite';
import { NOME_POSICAO, POSICOES, SEGUNDOS_VOTACAO, emMinutos } from '../textos';
import type { Debate } from '../types/debate';

/** Ocupa o centro da sala antes do início, quando o que falta é chamar gente. */
export default function CartazDeEspera({ debate, participa }: { debate: Debate; participa: boolean }) {
  const { copiado, copiar } = useConvite(debate.id);
  const vaga = POSICOES.find((posicao) => !debate.participantes[posicao]);

  let chamada = 'Ainda dá tempo de chamar a plateia.';
  if (vaga) {
    chamada = participa
      ? 'Envie o convite a um oponente e chame a plateia.'
      : 'Ocupe a vaga ou envie o convite a quem aceite o desafio.';
  }

  return (
    <section className="cartaz" aria-label="Convite da sala">
      <h2>{vaga ? `Procura-se quem defenda a ${NOME_POSICAO[vaga]}` : 'Os dois lados estão na arena'}</h2>
      <p>{chamada}</p>

      <div className="cartaz-codigo">
        <span>Código da sala</span>
        <strong>{debate.id}</strong>
      </div>

      <button type="button" className="retro-button retro-button-secondary" onClick={copiar}>
        <span aria-live="polite">{copiado ? 'Copiado!' : 'Copiar convite'}</span>
      </button>

      <dl className="cartaz-regras">
        <div><dt>Rodadas</dt><dd>{debate.totalRodadas}</dd></div>
        <div><dt>Por turno</dt><dd>{emMinutos(debate.segundosPorTurno)}</dd></div>
        <div><dt>Votação</dt><dd>{emMinutos(SEGUNDOS_VOTACAO)}</dd></div>
      </dl>
    </section>
  );
}
