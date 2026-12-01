import { describe, expect, it } from "vitest";
import { htmlToMarkdown } from "./htmlMarkdown";

describe("htmlToMarkdown", () => {
  it("garde titres, gras et listes", () => {
    const md = htmlToMarkdown("<h1>Compte rendu</h1><p>Réunion du <b>3 juin</b>.</p><ul><li>Coller</li><li>Recopier</li></ul>");
    expect(md).toBe("# Compte rendu\n\nRéunion du **3 juin**.\n\n- Coller\n- Recopier");
  });

  it("convertit un tableau en tableau Markdown", () => {
    const md = htmlToMarkdown("<table><tr><th>Lot</th><th>État</th></tr><tr><td>Interface</td><td>Fait</td></tr></table>");
    expect(md).toBe("| Lot | État |\n| --- | --- |\n| Interface | Fait |");
  });

  it("retire les images encodées et les scripts, qui coûteraient des jetons pour rien", () => {
    const md = htmlToMarkdown('<p>Avant</p><img src="data:image/png;base64,AAAA"><script>alert(1)</script><p>Après</p>');
    expect(md).toBe("Avant\n\nAprès");
  });

  it("garde le texte de remplacement d'une image quand il existe", () => {
    expect(htmlToMarkdown('<p><img src="x.png" alt="Schéma du circuit"></p>')).toBe("[Image : Schéma du circuit]");
  });

  it("transforme les puces collées depuis Word en liste", () => {
    const md = htmlToMarkdown("<p class=MsoListParagraph>·&nbsp;&nbsp;&nbsp;Premier point</p><p class=MsoListParagraph>·&nbsp;&nbsp;&nbsp;Deuxième point</p>");
    expect(md).toBe("- Premier point\n\n- Deuxième point");
  });

  it("ne garde que le corps d'une page complète", () => {
    expect(htmlToMarkdown("<html><head><title>T</title><style>p{}</style></head><body><p>Contenu</p></body></html>")).toBe("Contenu");
  });
});
