"use client";

import { useState } from "react";
import { FiFileText } from "react-icons/fi";
import { dataLocal, type Aula } from "./planejamento";
import { planejarPDF, type LinhaPDF } from "./plano-pdf";
import styles from "./cursos.module.css";

export function aulaVazia(aula: Aula) {
  return aula.situacao === "planejada" && !aula.publicada
    && !aula.titulo && !aula.modulo && !aula.conteudo && !aula.atividade && !aula.registro;
}

export default function ImportarPDF({ aulas, aplicar }: { aulas: Aula[]; aplicar: (aulas: Aula[]) => boolean }) {
  const [previa, definirPrevia] = useState<Aula[]>([]);
  const [status, definirStatus] = useState("");
  const [erro, definirErro] = useState("");
  const [lendo, definirLendo] = useState(false);
  const [publicar, definirPublicar] = useState(false);
  const vagas = aulas.filter(aulaVazia);

  async function importar(arquivo: File) {
    definirPrevia([]);
    definirPublicar(false);
    definirErro("");
    definirStatus("");
    definirLendo(true);
    try {
      const { getDocument, GlobalWorkerOptions, PasswordResponses } = await import("pdfjs-dist");
      GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const tarefa = getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) });
      try {
        const pdf = await tarefa.promise;
        const linhas: LinhaPDF[] = [];
        let semTexto = 0;
        for (let numero = 1; numero <= pdf.numPages; numero++) {
          definirStatus(`Lendo página ${numero} de ${pdf.numPages}…`);
          const pagina = await pdf.getPage(numero);
          const conteudo = await pagina.getTextContent();
          const extraidas: Array<LinhaPDF & { tamanho: number }> = [];
          let texto = "";
          let tamanho = 0;
          let linhaY: number | undefined;
          function finalizarLinha() {
            const limpa = texto.trim();
            if (limpa && !/^\d+$/.test(limpa)) extraidas.push({ texto: limpa, pagina: numero, tamanho });
            texto = "";
            tamanho = 0;
          }
          for (const item of conteudo.items) {
            if (!("str" in item)) continue;
            const y = item.transform[5];
            if (linhaY !== undefined && Math.abs(y - linhaY) > 3) finalizarLinha();
            texto += item.str + " ";
            tamanho = Math.max(tamanho, item.height);
            linhaY = y;
            if (item.hasEOL) finalizarLinha();
          }
          finalizarLinha();
          const tamanhos = extraidas.map((linha) => linha.tamanho).sort((a, b) => a - b);
          const mediana = tamanhos[Math.floor(tamanhos.length / 2)];
          for (const linha of extraidas) {
            linhas.push({ ...linha, destaque: linha.texto.length < 115 && linha.tamanho > mediana * 1.17 });
          }
          if (!extraidas.length) semTexto++;
        }
        if (!linhas.length) {
          definirErro("O PDF não contém texto selecionável. Use uma versão com texto ou aplique OCR antes de importar.");
          return;
        }
        const plano = planejarPDF(linhas, vagas);
        definirPrevia(plano);
        definirStatus(`${pdf.numPages} páginas analisadas · ${plano.length} aulas organizadas.${semTexto ? ` ${semTexto} página(s) sem texto selecionável.` : ""}`);
      } catch (falha) {
        if (falha && typeof falha === "object" && "code" in falha && falha.code === PasswordResponses.NEED_PASSWORD) {
          definirErro("Este PDF está protegido por senha. Envie uma cópia desbloqueada.");
        } else {
          throw falha;
        }
      } finally {
        await tarefa.destroy();
      }
    } catch {
      definirErro("Não foi possível ler o PDF. Confira se o arquivo abre normalmente e tente novamente.");
    } finally {
      definirLendo(false);
      definirStatus((anterior) => anterior.startsWith("Lendo página") ? "" : anterior);
    }
  }

  return <section className={styles.formulario}>
    <h2><FiFileText aria-hidden="true" /> Planejar aulas com PDF</h2>
    <p>Selecione a apostila para organizar os módulos e distribuir o conteúdo pelas datas livres da turma.</p>
    <label>Apostila em PDF<input type="file" accept=".pdf,application/pdf" disabled={lendo || !vagas.length} onChange={(event) => {
      const arquivo = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (arquivo) void importar(arquivo);
    }} /></label>
    {!vagas.length && !previa.length && <p>Adicione uma aula sem conteúdo para importar material nesta turma.</p>}
    {status && <p role="status">{status}</p>}
    {erro && <p className={styles.erro} role="alert">{erro}</p>}
    {!!previa.length && <>
      <details className={styles.aula}>
        <summary>Revisar cronograma sugerido</summary>
        <ol className={styles.detalhes}>
          {previa.map((aula) => <li key={aula.id}><strong>{dataLocal(aula.data)} · {aula.titulo}</strong><p>{aula.modulo} · {aula.conteudo.split("\n")[0]}</p></li>)}
        </ol>
      </details>
      <label className={styles.checkbox}><input type="checkbox" checked={publicar} onChange={(event) => definirPublicar(event.target.checked)} /> Exibir todas as aulas importadas na área do aluno</label>
      <div className={styles.acoes}>
        <button className={styles.primario} onClick={() => {
          if (aplicar(previa.map((aula) => ({ ...aula, publicada: publicar })))) {
            definirPrevia([]);
            definirStatus("");
          }
        }}>Aplicar ao calendário</button>
        <button className={styles.secundario} onClick={() => {
          definirPrevia([]);
          definirStatus("");
        }}>Descartar prévia</button>
      </div>
    </>}
  </section>;
}
