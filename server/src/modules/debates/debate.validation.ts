import type { Posicao } from './debate.types.js';

// Os tipos dos eventos só valem em compilação. Em execução, o payload vem da
// rede e pode ser qualquer coisa — por isso tudo aqui parte de unknown.

export const LIMITES = {
    nome: { min: 2, max: 40 },
    tema: { min: 5, max: 120 },
    argumento: { min: 1, max: 500 },
} as const;

export const OPCOES_RODADAS: readonly number[] = [1, 3, 5];
export const OPCOES_SEGUNDOS: readonly number[] = [60, 120, 180];

type Campos = Record<string, unknown>;

export function lerObjeto(valor: unknown): Campos {
    return typeof valor === 'object' && valor !== null ? (valor as Campos) : {};
}

/** Devolve o texto sem espaços nas pontas, ou null se estiver fora dos limites. */
export function lerTexto(valor: unknown, limite: { min: number; max: number }): string | null {
    if (typeof valor !== 'string') return null;
    const texto = valor.trim();
    return texto.length >= limite.min && texto.length <= limite.max ? texto : null;
}

export function lerPosicao(valor: unknown): Posicao | null {
    return valor === 'tese' || valor === 'antitese' ? valor : null;
}

export function lerOpcao(valor: unknown, opcoes: readonly number[]): number | null {
    return typeof valor === 'number' && opcoes.includes(valor) ? valor : null;
}

export function lerIdDebate(valor: unknown): string | null {
    return typeof valor === 'string' ? valor.trim().toUpperCase() : null;
}

export function lerSessaoId(valor: unknown): string | null {
    return typeof valor === 'string' && /^[0-9a-f]{32}$/.test(valor) ? valor : null;
}
