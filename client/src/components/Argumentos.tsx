import { NOME_POSICAO, POSICOES } from '../textos';
import type { Debate, Posicao } from '../types/debate';

/** Os argumentos agrupados por rodada, incluindo os turnos que venceram em branco. */
export default function Argumentos({ debate }: { debate: Debate }) {
  const rodadas = Array.from({ length: debate.rodadaAtual }, (_, indice) => indice + 1);

  return rodadas.map((rodada) => {
    const falas = POSICOES.flatMap((posicao) => {
      const argumento = debate.argumentos.find((a) => a.rodada === rodada && a.posicao === posicao);
      if (argumento) {
        return (
          <article key={posicao} className={`argumento argumento-${posicao} argumento-entrar`}>
            <header>
              <strong>{argumento.autor}</strong> {NOME_POSICAO[posicao]}
            </header>
            <p>{argumento.conteudo}</p>
          </article>
        );
      }
      if (!turnoEncerrado(debate, rodada, posicao)) return [];
      return (
        <p key={posicao} className={`argumento-perdido argumento-${posicao}`}>
          {debate.participantes[posicao]?.nome ?? NOME_POSICAO[posicao]} deixou o tempo acabar.
        </p>
      );
    });

    if (falas.length === 0) return null;
    return (
      <section key={rodada} className="rodada" aria-label={`Rodada ${rodada}`}>
        <h2 className="rodada-titulo">Rodada {rodada}</h2>
        {falas}
      </section>
    );
  });
}

/** O servidor não registra turno perdido; dá para deduzi-lo pelo ponto em que o debate está. */
function turnoEncerrado(debate: Debate, rodada: number, posicao: Posicao): boolean {
  if (rodada < debate.rodadaAtual) return true;
  if (debate.status === 'votacao') return true;
  // Num abandono, o último turno foi interrompido, não perdido.
  if (debate.status === 'finalizado') return debate.resultado?.motivo !== 'abandono';
  return posicao === 'tese' && debate.turno === 'antitese';
}
