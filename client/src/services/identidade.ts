const CHAVE_SESSAO = 'agora:sessao';
const CHAVE_NOME = 'agora:nome-do-orador';

function gerarSessaoId(): string {
  // getRandomValues funciona também fora de HTTPS; randomUUID, não.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Segredo que identifica esta aba para o servidor. Fica no sessionStorage:
 * sobrevive ao F5, mas cada aba é uma pessoa — dá para testar um debate
 * inteiro abrindo várias abas.
 */
export function obterSessaoId(): string {
  try {
    const salvo = sessionStorage.getItem(CHAVE_SESSAO);
    if (salvo) return salvo;
    const novo = gerarSessaoId();
    sessionStorage.setItem(CHAVE_SESSAO, novo);
    return novo;
  } catch {
    // Armazenamento bloqueado: a sessão vale até recarregar a página.
    return gerarSessaoId();
  }
}

export function obterNomeSalvo(): string {
  try {
    return localStorage.getItem(CHAVE_NOME) ?? '';
  } catch {
    return '';
  }
}

export function salvarNome(nome: string): void {
  try {
    localStorage.setItem(CHAVE_NOME, nome);
  } catch {
    // Só perde a conveniência de lembrar o nome.
  }
}
