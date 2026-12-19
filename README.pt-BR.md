# Grabby Go

[English](README.md) · **Português (Brasil)**

Protótipo offline de coleta e revisão de observações de pedestres. O percurso fictício vai da Praça de Desembarque do Aeroporto Municipal de Vila Ipê à Escola Municipal Horizonte. A vistoria se limita à primeira travessia em via pública, à calçada da avenida e à travessia em frente à escola. Não é uma certificação de segurança nem um relatório sobre um lugar real.

## Como testar

**[Abrir o Grabby Go](https://overtiredguiga.github.io/grab-go/)** · [Downloads e QRs de teste](https://github.com/OvertiredGuiga/grab-go/releases)

Abra a página HTTPS uma vez com internet em cada aparelho e aguarde **Pronto para uso offline neste navegador**. Depois, reabra sem internet no mesmo navegador. Se adicionar à tela de início, abra o atalho ainda com internet e aguarde a mesma confirmação ali. Não precisa de terminal, Python nem loja de aplicativos. O celular mostra os QRs; só o notebook receptor pede acesso à câmera. A demonstração fictícia sem câmera fica na tela da coordenação.

Depois de preparar o modo offline, você pode tocar em **Manter disponível offline** para pedir proteção contra limpeza automática. O navegador decide se concede. Essa proteção é opcional e não é o mesmo que o aviso **Pronto para uso offline neste navegador**.

No celular, use **Lote fictício de teste → Carregar exemplo no emissor → Iniciar sequência de QR**. No notebook, abra **Notebook da coordenação → Iniciar câmera**. O botão **Carregar demonstração fictícia** reproduz a sequência sem câmera física. A alternativa manual usa os lotes JSON individuais em `fixtures/`.

1. Envie os lotes de exemplo **A, B, A de novo e C**. Interrompa uma leitura antes do fim, confira que nada parcial entrou e retome a leitura.
2. A repetição exata de A não deve gerar registros. No final, o relatório mostra **3 lotes, 12 observações e 1 divergência**.
3. A divergência em P1 de manhã vem de dois relatos independentes da travessia, um `good` e outro `issue`. Mantenha os dois, sinalize para revisão humana e exporte o CSV.
4. Ausência de observação e `not_observed` não equivalem a uma boa condição. As referências de evidência são fictícias. Não há nomes, fotos, endereços residenciais nem GPS.

A demonstração num único aparelho e a importação por arquivo ou imagem são caminhos de teste. Nenhum deles prova leitura óptica ao vivo entre aparelhos físicos. O canal óptico não é confidencial por si só. Uma leitura bem-sucedida não autentica o remetente.

## Próximo teste

O [Decimen](https://github.com/bashalarmistalt/decimen-optical-transfer) já transfere arquivos pela câmera. O [KoboToolbox](https://support.kobotoolbox.org/data-collection-tools.html) já coleta formulários offline. Este protótipo foca no passo entre a coleta e a revisão: reunir relatos estruturados sem rede e mostrar divergências. Antes de apresentar o projeto ao [Codex for Open Source](https://developers.openai.com/community/codex-for-oss), faça um piloto real e reúna evidência de uso e manutenção. Uma demo funcionando não comprova elegibilidade nem seleção.

## Armazenamento local e licenças

O navegador pode guardar rascunhos, lotes recebidos e partes de lotes pendentes. A proteção opcional não envia nada, não faz backup e não impede uma limpeza manual dos dados do site. Para recuperar lotes, guarde os JSONs exportados; o CSV é para consulta. O app não envia nem salva imagens da câmera.

O código original do projeto ainda não tem uma licença de reutilização declarada. As bibliotecas incluídas mantêm suas licenças e atribuições; veja os [avisos de terceiros](vendor/THIRD_PARTY_NOTICES.md).
