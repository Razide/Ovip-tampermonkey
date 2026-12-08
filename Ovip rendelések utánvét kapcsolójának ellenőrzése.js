// ==UserScript==
// @name         Ovip rendelések utánvét kapcsolójának ellenőrzése
// @namespace    http://tampermonkey.net/
// @version      1.5
// @description  Utánvét státusz ellenőrzése az aloldalakon, vizuális visszajelzéssel
// @author       Gemini
// @match        https://www.ovip.hu/rendelesek/*
// @grant        GM_xmlhttpRequest
// ==/UserScript==

(function() {
	'use strict';

	function insertCheckButton() {
		const targetContainer = $('.col-lg-12.col-md-12.col-sm-12.col-xs-12').first();
		if (targetContainer.length && $('#utanevet-ellenorzo-btn').length === 0) {
			const buttonHtml = `
			<div class="col-sm-3 col-xs-12">
			<div class="form-group">
			<div class="col-md-12 form-group">
			<label>Művelet</label><br>
			<button type="button" id="utanevet-ellenorzo-btn" class="btn btn-primary btn-sm">
			Utánvét ellenőrzés
			</button>
			</div>
			</div>
			</div>
			`;
			targetContainer.append(buttonHtml);
		}
	}

	async function startValidation() {
		const rows = $('table.table-striped.jambo_table tbody tr.pointer');
		const btn = $('#utanevet-ellenorzo-btn');

		btn.prop('disabled', true).text('Folyamatban...');

		for (let i = 0; i < rows.length; i++) {
			const row = $(rows[i]);
			const rowHtml = row.html();

			// Utánvét keresése (normál és HTML entity formátumban is)
			const isUtanvet = rowHtml.includes('Fizetési mód:</b> Utánvét') ||
			rowHtml.includes('Fizetési mód:&lt;/b&gt; Utánvét') ||
			rowHtml.includes('Fizetési mód: Utánvét');

			if (!isUtanvet) continue;

			const onClickAttr = row.find('td[onclick*="rendelesbeLepes"]').first().attr('onclick') || "";
			const parts = onClickAttr.match(/\(([^)]+)\)/);

if (parts && parts[1]) {
	const args = parts[1].split(',').map(s => s.trim().replace(/['"]/g, ''));
	const id = args[0];
	let params = args[2] || "";

	params = params.replace(/&amp;/g, '&');
	if (params && !params.startsWith('&')) params = '&' + params;

	const targetUrl = `https://www.ovip.hu/rendelesek/?id=${id}${params}`;

	row.css('background-color', '#fff9c4');

	try {
		const hasTag = await checkSubPage(targetUrl);
		row.css('background-color', hasTag ? '#d4edda' : '#f8d7da');
	} catch (e) {
		row.css('background-color', '#eee');
	}
}
		}

		btn.prop('disabled', false).text('Utánvét ellenőrzés');
	}

	function checkSubPage(url) {
		return new Promise((resolve) => {
			GM_xmlhttpRequest({
				method: "GET",
				url: url,
				onload: function(response) {
					const targetSnippet = '<p><i class="oi oi-receipt-o"></i> <b>Utánvétes</b>';
					resolve(response.responseText.includes(targetSnippet));
				},
				onerror: () => resolve(false)
			});
		});
	}

	// Inicializálás késleltetve a dinamikus tartalom miatt
	setTimeout(insertCheckButton, 200);

	// Eseménykezelő regisztrálása
	$(document).off('click', '#utanevet-ellenorzo-btn').on('click', '#utanevet-ellenorzo-btn', function(e) {
		e.preventDefault();
		startValidation();
	});

})();
