/** On a narrow screen each row of a table is a card. For that, each cell has the name of its column, and the roles say that it still is
 * a table. */
export function tables(html) {
	return html.replace(/<table([^>]*)>(.*?)<\/table>/gs, (_, more, inside) => {
		const names = [...inside.matchAll(/<th[^>]*>(.*?)<\/th>/gs)].map(([, name]) =>
			name.replace(/<[^>]+>/g, '').replace(/"/g, '&quot;')
		);
		const cells = inside
			.replace(/<tr>(.*?)<\/tr>/gs, (_, row) => {
				let column = 0;
				return `<tr role="row">${row.replace(/<td>(.*?)<\/td>/gs, (_, text) => {
					const open = `<td role="cell" data-name="${names[column++]}">`;
					return text.trim() ? `${open}<div>${text}</div></td>` : `${open}</td>`;
				})}</tr>`;
			})
			.replace(/<th>/g, '<th role="columnheader">')
			.replace(/<(thead|tbody)>/g, '<$1 role="rowgroup">');
		return `<table role="table"${more} data-columns="${names.length}">${cells}</table>`;
	});
}
