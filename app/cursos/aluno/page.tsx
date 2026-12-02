import type { Metadata } from "next";
import Portal from "../portal";

export const metadata: Metadata = { title: "Área do aluno" };

export default function Aluno() {
  return <Portal professor={false} />;
}
