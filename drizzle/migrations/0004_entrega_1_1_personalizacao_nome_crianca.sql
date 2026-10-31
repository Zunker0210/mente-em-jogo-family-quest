-- Correção 4: conteúdo pedagógico usa {{nomeCrianca}} (slugs e IDs preservados; nenhum dado de família alterado)
update public.activities set title='Grande circuito de aventuras' where slug='grande-circuito-n1' and title='Grande circuito do Gustavo';
update public.activities set title='O grande desafio das descobertas' where slug='grande-desafio-n2' and title='O grande desafio do Gustavo';
update public.activities set text_example=replace(text_example,'"Peixe!" Ele fica parado e ri.','"Peixe!" Gustavo fica imóvel e ri.') where slug='comando-dos-animais';
update public.activities set text_example=replace(text_example,'Ele olha e diz','Gustavo olha e diz') where slug='o-que-desapareceu';
update public.activities set text_example=replace(text_example,'; ele troca por','; então troca por') where slug='ponte-para-o-carrinho';
update public.activities set text_example=replace(text_example,'e ele decide deixá-lo','e Gustavo decide deixá-lo') where slug='separe-os-tesouros';
update public.activities set text_example=replace(text_example,'Gustavo','{{nomeCrianca}}') where text_example like '%Gustavo%';