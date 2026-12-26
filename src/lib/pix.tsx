function crc16(payload: string): string {
  let crc = 0xffff
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1
    }
  }
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, '0')
}

function field(id: string, value: string): string {
  return `${id}${value.length.toString().padStart(2, '0')}${value}`
}

function limparTexto(texto: string, max: number): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .trim()
    .slice(0, max)
}

export function gerarPayloadPix({
  chave,
  nome,
  cidade,
  valor,
  txid = '***',
}: {
  chave: string
  nome: string
  cidade: string
  valor: number
  txid?: string
}): string {
  const merchantAccount = field(
    '26',
    field('00', 'BR.GOV.BCB.PIX') + field('01', chave.trim())
  )

  const payloadSemCrc =
    field('00', '01') +
    merchantAccount +
    field('52', '0000') +
    field('53', '986') +
    field('54', valor.toFixed(2)) +
    field('58', 'BR') +
    field('59', limparTexto(nome, 25)) +
    field('60', limparTexto(cidade, 15)) +
    field('62', field('05', txid)) +
    '6304'

  return payloadSemCrc + crc16(payloadSemCrc)
}