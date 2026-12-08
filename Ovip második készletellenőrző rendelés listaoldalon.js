// ==UserScript==
// @name         OVIP Második készletellenőrzés rendelés listaoldalon
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Rendelések készletellenőrzése a háttérben
// @author       Your Name
// @match        https://www.ovip.hu/rendelesek/*
// @grant        GM_xmlhttpRequest
// ==/UserScript==

(function() {
	'use strict';

	// 1. Ellenőrizzük a H2 címsort a futáshoz
	const headerTitle = $("h2:contains('Összetett kereső')");
	if (headerTitle.length === 0) return;

	// 2. Gomb beszúrása a megadott checkbox alá
	const container = $("div.col-md-12.form-group:has(input#teljesithetok)");
	if (container.length === 0) return;

	const $btn = $('<button type="button" class="btn btn-info" id="second-check-btn" style="margin-top:10px;">' +
	'<i class="fa fa-refresh"></i> Második ellenőrzés</button>');
	container.append("<br>", $btn);

	// 3. Kattintás esemény
	$btn.on('click', async function() {
		// Gomb állapotának módosítása (loading)
		$btn.prop('disabled', true).html('<i class="fa fa-spinner fa-spin"></i> Ellenőrzés folyamatban...');

		// Csak a "success" (teljesíthető) sorokat keressük ki
		const rows = $("tr.even.pointer:has(input[data-teljesitheto-szin='success'])");
		const promises = [];

		rows.each(function() {
			const $row = $(this);
			const orderId = $row.find('input.tomeges_muvelet_kivalaszto').val();

			// Megkeressük az onclick eseményből a paramétereket az URL-hez
			const onClickAttr = $row.find('td.belepo_sor').first().attr('onclick') || "";
			const match = onClickAttr.match(/rendelesbeLepes\((\d+),\s*'(\d+)'/);

			if (match) {
				const id = match[1];
				const statusz = match[2];
				// URL összeállítása a részletekért
				const detailUrl = `https://www.ovip.hu/rendelesek/index.php?statusz=${statusz}&id=${id}&kereses=ok`;

				promises.push(checkOrderDetails(detailUrl, $row));
			}
		});

			// Megvárjuk, amíg az összes kérés lefut
			await Promise.all(promises);

			// Visszaállítjuk a gombot
			$btn.prop('disabled', false).html('<i class="fa fa-check"></i> Ellenőrzés kész');
	});

		// Függvény a háttérben való ellenőrzéshez
		function checkOrderDetails(url, $originalRow) {
			return new Promise((resolve) => {
				GM_xmlhttpRequest({
					method: "GET",
					url: url,
					onload: function(response) {
						const doc = new DOMParser().parseFromString(response.responseText, "text/html");
						const $detailRows = $(doc).find("table.table-striped tr:has(td)");

						let shouldRemove = false;

						$detailRows.each(function() {
							const $tr = $(this);

							// 1. szám kinyerése: <td class="text-right"><b>2 db</b>...
							const stockText = $tr.find('td.text-right:has(b)').first().find('b').text();
							const stockVal = parseInt(stockText) || 0;

							// 2. szám kinyerése: <span class="text-success">2 db</span>
							const orderText = $tr.find('span.text-success').text();
							const orderVal = parseInt(orderText) || 0;

							// Vizsgálat: ha a rendelt mennyiség (2. szám) nagyobb, mint a készlet (1. szám)
							// Megjegyzés: A leírásod alapján (2 nagyobb mint 1) -> törlés
							if (orderVal > stockVal) {
								shouldRemove = true;
								return false; // break jquery loop
							}
						});

						if (shouldRemove) {
							$originalRow.fadeOut(400, function() { $(this).remove(); });
						}
						resolve();
					},
					onerror: function() {
						console.error("Hiba a lekérés során: " + url);
						resolve();
					}
				});
			});
		}
})();
