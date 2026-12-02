import type { Metadata } from "next";
import Portal from "../portal";

export const metadata: Metadata = { title: "Área do professor" };

export default function Professor() {
  return <Portal professor />;
}
