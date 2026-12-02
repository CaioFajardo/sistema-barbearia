const HORA = 60 * 60_000;
export const FUSO_BRASILIA = -3 * HORA;

export interface Periodo {
  inicio: Date;
  fim: Date;
}

export function expedienteDe(data: string): (Periodo & { almoco: Periodo | null }) | null {
  const dataUtc = new Date(`${data}T00:00:00Z`);
  const diaDaSemana = dataUtc.getUTCDay();
  if (diaDaSemana === 0) return null;

  const meiaNoite = dataUtc.getTime() - FUSO_BRASILIA;
  const sabado = diaDaSemana === 6;
  const meioDia = new Date(meiaNoite + 12 * HORA);
  return {
    inicio: new Date(meiaNoite + 8 * HORA),
    fim: sabado ? meioDia : new Date(meiaNoite + 18 * HORA),
    almoco: sabado ? null : { inicio: meioDia, fim: new Date(meiaNoite + 13 * HORA) },
  };
}

export function haSobreposicao(a: Periodo, b: Periodo) {
  return a.inicio < b.fim && a.fim > b.inicio;
}
