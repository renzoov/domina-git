// Plugin de hast para Sätteri: las tablas de las lecciones reciben el foco (tabindex="0").
// En pantallas angostas se desplazan de costado, y así también se pueden mover con el teclado.
export const tablasConFoco = {
  name: 'tablas-con-foco',
  element: { filter: ['table'], visit(nodo, ctx) { ctx.setProperty(nodo, 'tabIndex', 0); } },
};
