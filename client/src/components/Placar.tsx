import { useCronometro } from '../hooks/useCronometro';
import { NOME_POSICAO, SEGUNDOS_VOTACAO } from '../textos';
import type { Debate, Posicao } from '../types/debate';

interface Props {
  debate: Debate;
  minhaPosicao: Posicao | null;
  prazo: number | null;
}

/** Os dois lados, o relógio e a rodada. No fim, o relógio dá lugar aos votos. */
export default function Placar({ debate, minhaPosicao, prazo }: Props) {
  const segundos = useCronometro(prazo);
  const duracao = debate.status === 'votacao' ? SEGUNDOS_VOTACAO : debate.segundosPorTurno;
  const urgente = segundos !== null && segundos <= 10;

  return (
    <div className="placar">
      <Lado posicao="tese" debate={debate} minhaPosicao={minhaPosicao} />

      <div className={`placar-centro${urgente ? ' placar-urgente' : ''}`}>
        <Rodadas atual={debate.rodadaAtual} total={debate.totalRodadas} />
        <strong>{segundos === null ? textoCentral(debate) : formatarTempo(segundos)}</strong>
        <span>{debate.totalEspectadores} na plateia</span>
        {segundos !== null && (
          <span className="placar-ampulheta" aria-hidden="true">
            <span style={{ transform: `scaleX(${Math.min(1, segundos / duracao)})` }} />
          </span>
        )}
      </div>

      <Lado posicao="antitese" debate={debate} minhaPosicao={minhaPosicao} />
    </div>
  );
}

function Rodadas({ atual, total }: { atual: number; total: number }) {
  const texto = atual > 0
    ? `Rodada ${atual} de ${total}`
    : `${total} ${total === 1 ? 'rodada' : 'rodadas'}`;

  return (
    <span className="placar-rodadas">
      {texto}
      <span className="placar-marcas" aria-hidden="true">
        {Array.from({ length: total }, (_, indice) => (
          <i key={indice} className={indice < atual ? 'marca-acesa' : undefined} />
        ))}
      </span>
    </span>
  );
}

function Lado({ posicao, debate, minhaPosicao }: {
  posicao: Posicao;
  debate: Debate;
  minhaPosicao: Posicao | null;
}) {
  const orador = debate.participantes[posicao];
  const naVez = debate.turno === posicao;
  const venceu = debate.resultado?.vencedor === posicao;

  let situacao = '';
  if (orador && !orador.conectado && debate.status !== 'finalizado') situacao = 'Reconectando…';
  else if (naVez) situacao = 'Com a palavra';
  else if (venceu) situacao = 'Venceu';

  const classes = ['placar-lado', `placar-${posicao}`];
  if (!orador) classes.push('placar-vaga');
  if (naVez || venceu) classes.push('placar-destaque');
  else if (debate.turno || debate.resultado?.vencedor) classes.push('placar-recuado');

  return (
    <div className={classes.join(' ')}>
      <span>{NOME_POSICAO[posicao]}{minhaPosicao === posicao && ' · você'}</span>
      <strong>{orador?.nome ?? 'Vaga aberta'}</strong>
      <small>{situacao || '\u00A0'}</small>
    </div>
  );
}

function textoCentral({ status, resultado }: Debate): string {
  if (status !== 'finalizado') return 'VS';
  return resultado?.motivo === 'votos' ? `${resultado.votos.tese}×${resultado.votos.antitese}` : 'FIM';
}

function formatarTempo(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  return `${String(minutos).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;
}
