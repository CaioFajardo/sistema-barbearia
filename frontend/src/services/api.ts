// Cliente HTTP único do sistema. Use sempre `api.get/post/patch/put/delete`.

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

/** Chave do localStorage com o id da empresa ativa (gravada pelo EmpresaContext). */
export const CHAVE_EMPRESA_ID = 'empresaId'

// Avisos globais: o restante do app se inscreve sem que cada tela precise tratar.
type Ouvinte<T> = (valor: T) => void

function criarAviso<T>() {
  const ouvintes = new Set<Ouvinte<T>>()
  return {
    emitir: (valor: T) => ouvintes.forEach((ouvinte) => ouvinte(valor)),
    assinar: (ouvinte: Ouvinte<T>) => {
      ouvintes.add(ouvinte)
      return () => {
        ouvintes.delete(ouvinte)
      }
    },
  }
}

/** `null` quando a API está respondendo; caso contrário, o motivo. */
export const avisoDeConexao = criarAviso<string | null>()
/** A empresa enviada no header não existe mais ou foi inativada. */
export const avisoDeEmpresaIndisponivel = criarAviso<{ empresaId: string; mensagem: string }>()

export class ApiError extends Error {
  /** Código HTTP; 0 quando a API não respondeu. */
  status: number

  constructor(mensagem: string, status: number) {
    super(mensagem)
    this.name = 'ApiError'
    this.status = status
  }
}

/** Texto legível para exibir qualquer erro capturado em um `catch`. */
export function mensagemDeErro(erro: unknown): string {
  return erro instanceof ApiError ? erro.message : 'Ocorreu um erro inesperado. Tente novamente.'
}

// Mensagens que o NestJS e o class-validator geram em inglês
const TRADUCOES: [RegExp, string][] = [
  [/^Internal server error$/, 'Erro interno no servidor. Tente novamente em instantes.'],
  [/^Cannot (\w+) (.+)$/, 'Recurso ainda não disponível na API ($1 $2).'],
  [/^Validation failed.*$/, 'Identificador inválido.'],
  [/^each value in (\w+) must be an integer number$/, 'Todos os itens de "$1" devem ser números inteiros.'],
  [/^All (\w+)'s elements must be unique$/, 'O campo "$1" não pode ter itens repetidos.'],
  [/^(\w+) should not be (empty|null or undefined)$/, 'O campo "$1" é obrigatório.'],
  [/^(\w+) must be a string$/, 'O campo "$1" deve ser um texto.'],
  [/^(\w+) must be an integer number$/, 'O campo "$1" deve ser um número inteiro.'],
  [/^(\w+) must be a positive number$/, 'O campo "$1" deve ser maior que zero.'],
  [/^(\w+) must not be less than (\d+)$/, 'O campo "$1" deve ser no mínimo $2.'],
  [/^(\w+) must be a boolean value$/, 'O campo "$1" deve ser verdadeiro ou falso.'],
  [/^(\w+) must be a valid ISO 8601 date string$/, 'O campo "$1" deve ser uma data válida.'],
  [/^(\w+) must be an array$/, 'O campo "$1" deve ser uma lista.'],
  [/^(\w+) should not be an empty array$|^(\w+) must not be empty$/, 'Selecione ao menos um item.'],
]

function traduzir(mensagem: string): string {
  for (const [padrao, traducao] of TRADUCOES) {
    if (padrao.test(mensagem)) return mensagem.replace(padrao, traducao)
  }
  return mensagem
}

function extrairMensagem(corpo: unknown, status: number): string {
  const mensagem = (corpo as { message?: string | string[] } | null)?.message
  const lista = (Array.isArray(mensagem) ? mensagem : [mensagem]).filter(
    (m): m is string => typeof m === 'string' && Boolean(m.trim()),
  )
  if (lista.length > 0) return lista.map((m) => traduzir(m.trim())).join(' • ')
  if (status === 503) return 'O serviço está temporariamente indisponível. Tente novamente em instantes.'
  if (status >= 500) return 'O servidor não conseguiu processar a solicitação. Tente novamente em instantes.'
  return `O servidor recusou a solicitação (erro ${status}).`
}

type OpcoesRequisicao = { empresaId: number }

async function requisitar<T>(metodo: string, caminho: string, dados?: unknown, opcoes?: OpcoesRequisicao): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (dados !== undefined) headers['Content-Type'] = 'application/json'

  const empresaId = opcoes ? String(opcoes.empresaId) : localStorage.getItem(CHAVE_EMPRESA_ID)
  if (empresaId) headers['x-empresa-id'] = empresaId

  let resposta: Response
  let texto: string
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method: metodo,
      headers,
      body: dados === undefined ? undefined : JSON.stringify(dados),
      signal: AbortSignal.timeout(10_000),
    })
    texto = await resposta.text()
  } catch (erro) {
    const demorou = erro instanceof DOMException && erro.name === 'TimeoutError'
    const mensagem = demorou
      ? 'O servidor demorou demais para responder.' +
        (metodo === 'GET' ? '' : ' Confira se a alteração foi salva antes de repetir.')
      : 'Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.'
    avisoDeConexao.emitir(mensagem)
    throw new ApiError(mensagem, 0)
  }

  let corpo: unknown = texto || null
  try {
    corpo = texto ? JSON.parse(texto) : null
  } catch {
    // resposta que não é JSON: mantém o texto
  }

  if (!resposta.ok) {
    const mensagem = extrairMensagem(corpo, resposta.status)
    // 503: a API respondeu, mas o banco de dados não.
    avisoDeConexao.emitir(resposta.status === 503 ? mensagem : null)

    const codigo = (corpo as { codigo?: string } | null)?.codigo
    if (empresaId && codigo === 'EMPRESA_INDISPONIVEL') {
      avisoDeEmpresaIndisponivel.emitir({ empresaId, mensagem })
    }

    throw new ApiError(mensagem, resposta.status)
  }

  avisoDeConexao.emitir(null)

  return corpo as T
}

export const api = {
  get: <T>(caminho: string) => requisitar<T>('GET', caminho),
  post: <T>(caminho: string, dados: unknown, opcoes?: OpcoesRequisicao) => requisitar<T>('POST', caminho, dados, opcoes),
  patch: <T>(caminho: string, dados: unknown) => requisitar<T>('PATCH', caminho, dados),
  put: <T>(caminho: string, dados: unknown) => requisitar<T>('PUT', caminho, dados),
  delete: <T>(caminho: string) => requisitar<T>('DELETE', caminho),
}
