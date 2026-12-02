// Cliente HTTP único do sistema. Use sempre `api.get/post/patch/put/delete`.

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

/** Chave do localStorage com o id da empresa ativa (gravada pelo EmpresaContext). */
const modoDemo = import.meta.env.DEV && import.meta.env.MODE === 'demo'
export const CHAVE_EMPRESA_ID = modoDemo ? 'empresaIdDemo' : 'empresaId'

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
  return erro instanceof ApiError ? erro.message : 'Ocorreu um erro inesperado.'
}

// Mensagens que o NestJS e o class-validator geram em inglês
const TRADUCOES: [RegExp, string][] = [
  [/^Internal server error$/, 'Erro interno no servidor. Veja o terminal do back-end.'],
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
    (m): m is string => Boolean(m),
  )
  if (lista.length === 0) return `A API respondeu com erro ${status}.`
  return lista.map((m) => traduzir(m.trim())).join(' • ')
}

async function requisitar<T>(metodo: string, caminho: string, dados?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (dados !== undefined) headers['Content-Type'] = 'application/json'

  const empresaId = localStorage.getItem(CHAVE_EMPRESA_ID)
  if (empresaId) headers['x-empresa-id'] = empresaId

  let resposta: Response
  let texto: string
  try {
    resposta = modoDemo
      ? (await import('./apiDemo')).responderDemo(metodo, caminho, empresaId, dados)
      : await fetch(`${API_URL}${caminho}`, {
      method: metodo,
      headers,
      body: dados === undefined ? undefined : JSON.stringify(dados),
      signal: AbortSignal.timeout(10_000),
    })
    texto = await resposta.text()
  } catch (erro) {
    const demorou = erro instanceof DOMException && erro.name === 'TimeoutError'
    const mensagem = demorou
      ? 'A API demorou demais para responder.' +
        (metodo === 'GET' ? '' : ' Confira se a alteração foi salva antes de repetir.')
      : `Não foi possível conectar à API em ${API_URL}. Verifique se o back-end está rodando.`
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
  post: <T>(caminho: string, dados: unknown) => requisitar<T>('POST', caminho, dados),
  patch: <T>(caminho: string, dados: unknown) => requisitar<T>('PATCH', caminho, dados),
  put: <T>(caminho: string, dados: unknown) => requisitar<T>('PUT', caminho, dados),
  delete: <T>(caminho: string) => requisitar<T>('DELETE', caminho),
}
