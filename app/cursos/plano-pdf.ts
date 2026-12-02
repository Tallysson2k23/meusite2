import type { Aula } from "./planejamento";

export type LinhaPDF = { texto: string; pagina: number; destaque?: boolean };

const cabecalhoModulo = /^(m[oó]dulo|unidade|cap[ií]tulo)\s+(\d+|[IVXLCDM]+)\b/i;
const cabecalhoAula = /^aula\s+\d+\s*[:.\-–—]/i;

function dividir<T>(itens: T[], quantidade: number, peso: (item: T) => number) {
  const grupos: T[][] = [];
  let restante = itens.reduce((total, item) => total + peso(item), 0);
  let indice = 0;
  while (indice < itens.length) {
    const vagas = Math.min(quantidade - grupos.length, itens.length - indice);
    const limite = restante / vagas;
    let acumulado = 0;
    const grupo: T[] = [];
    do {
      const item = itens[indice++];
      grupo.push(item);
      acumulado += peso(item);
    } while (itens.length - indice >= vagas && (vagas === 1 || acumulado < limite));
    restante -= acumulado;
    grupos.push(grupo);
  }
  return grupos;
}

function tema(linhas: LinhaPDF[], alternativa: string) {
  const texto = linhas.find((linha) => linha.destaque)?.texto ?? linhas[0]?.texto;
  return texto ? texto.split(/[.!?](?:\s|$)/)[0].split(/\s+/).slice(0, 10).join(" ").slice(0, 120) : alternativa;
}

export function planejarPDF(linhas: LinhaPDF[], agenda: Aula[]) {
  if (!linhas.length || !agenda.length) return [];
  const modulos: LinhaPDF[][] = [[]];
  for (const linha of linhas) {
    if (cabecalhoModulo.test(linha.texto) && modulos.at(-1)!.length) modulos.push([]);
    modulos.at(-1)!.push(linha);
  }
  const secoes = modulos.length > agenda.length
    ? dividir(modulos, agenda.length, (modulo) => modulo.length).map((grupo) => grupo.flat())
    : modulos.length === 1 && !cabecalhoModulo.test(linhas[0].texto)
      ? dividir(linhas, Math.max(1, Math.min(12, Math.ceil(agenda.length / 4))), (linha) => linha.texto.length)
      : modulos;
  let restantes = agenda.length;
  let cursor = 0;
  let pesoRestante = linhas.reduce((total, linha) => total + linha.texto.length, 0);
  return secoes.flatMap((secao, indice) => {
    const peso = secao.reduce((total, linha) => total + linha.texto.length, 0);
    const vagas = Math.min(restantes - (secoes.length - indice - 1), Math.max(1, Math.round(restantes * peso / pesoRestante)));
    const nome = cabecalhoModulo.test(secao[0].texto) ? secao[0].texto : `Módulo ${indice + 1} · ${tema(secao, "Conteúdo da apostila")}`;
    const blocos: LinhaPDF[][] = [[]];
    let encontrouAula = false;
    for (const linha of secao) {
      if (cabecalhoAula.test(linha.texto)) {
        if (encontrouAula) blocos.push([]);
        encontrouAula = true;
      }
      blocos.at(-1)!.push(linha);
    }
    const encontros = blocos.length > vagas
      ? dividir(blocos, vagas, (bloco) => bloco.length).map((grupo) => grupo.flat())
      : encontrouAula ? blocos : dividir(secao, vagas, (linha) => linha.texto.length);
    pesoRestante -= peso;
    restantes -= encontros.length;
    return encontros.map((encontro) => {
      const aula = agenda[cursor++];
      const primeira = encontro[0].pagina;
      const ultima = encontro.at(-1)!.pagina;
      const tituloExplicito = encontro.find((linha) => cabecalhoAula.test(linha.texto));
      return {
        ...aula,
        titulo: tituloExplicito?.texto.slice(0, 160) ?? tema(encontro, `Aula ${cursor}`),
        modulo: nome.slice(0, 120),
        conteudo: `Apostila · ${primeira === ultima ? `página ${primeira}` : `páginas ${primeira}–${ultima}`}\n\n${encontro.map((linha) => linha.texto).join("\n")}`,
      };
    });
  });
}
