import type { DebateStatus, Posicao } from './types/debate';

export const POSICOES: readonly Posicao[] = ['tese', 'antitese'];

export const NOME_POSICAO: Record<Posicao, string> = {
  tese: 'Tese',
  antitese: 'Antítese',
};

export const NOME_STATUS: Record<DebateStatus, string> = {
  aguardando: 'Aguardando',
  em_andamento: 'Ao vivo',
  votacao: 'Votação',
  finalizado: 'Encerrado',
};

// Os mesmos limites de server/src/modules/debates/debate.validation.ts,
// que é quem de fato os impõe.
export const LIMITE_NOME = 40;
export const LIMITE_TEMA = 120;
export const LIMITE_TEXTO = 500;
export const OPCOES_RODADAS = [1, 3, 5];
export const OPCOES_SEGUNDOS = [60, 120, 180];
export const SEGUNDOS_VOTACAO = 60;

export const emMinutos = (segundos: number) => `${segundos / 60} min`;

export const TEMAS = [
  'A tecnologia amplia a liberdade?',
  'Existe mentira justificável?',
  'O trabalho remoto isola as pessoas?',
  'A arte precisa ser bela?',
  'Voto deveria ser facultativo?',
  'Redes sociais fazem mais mal do que bem?',
  'É possível separar a obra do autor?',
  'Errar ensina mais do que acertar?',
];
