// ==UserScript==
// @name         Ovip bevételezéskor rendelésellenőrzés
// @namespace    http://tampermonkey.net/
// @version      1.3
// @description  Bevételezésnél ellenőrzi a vevői rendeléseket és képet szúr be (csak gombnyomásra módosít táblázatot)
// @author       Gemini
// @match        https://www.ovip.hu/raktarkezelo/*
// @grant        GM_xmlhttpRequest
// @require      https://code.jquery.com/jquery-3.6.0.min.js
// ==/UserScript==

(function() {
	'use strict';

	const PALE_YELLOW = '#fffde7';

	// 1. Csak a gombot helyezzük el az induláskor
	function insertButton() {
		const targetContainer = $('.col-xs-12.table .btn-group');
		if (targetContainer.length && $('#rendeles-ellenorzes-btn').length === 0) {
			const $btn = $('<a/>', {
				id: 'rendeles-ellenorzes-btn',
				class: 'btn btn-sm btn-danger btn-round',
				title: 'Rendelésellenőrzés és képek betöltése',
				style: 'margin-left: 5px; cursor: pointer;',
				html: '<i class="fa fa-camera" style="vertical-align: middle;"></i> Rendelésellenőrzés'
			});

			$btn.on('click', function(e) {
				e.preventDefault();
				processProducts();
			});

			targetContainer.append($btn);
		}
	}

	// 2. A táblázat bővítése és az adatok lekérése
	function processProducts() {
		const $table = $('.table-responsive table.table-striped');
		const $theadRow = $table.find('thead tr');
		const rows = $table.find('tbody tr');

		// FEJLÉC MÓDOSÍTÁSA (Csak ha még nincs ott a Kép oszlop)
		if ($theadRow.length && $theadRow.find('.img-header').length === 0) {
			$theadRow.prepend('<th class="img-header">Kép</th>');
		}

		rows.each(function() {
			const $row = $(this);

			// ADATCELLA BESZÚRÁSA (Ha még nincs ott)
			if ($row.find('.product-img-cell').length === 0) {
				$row.prepend('<td class="product-img-cell" style="width: 60px; text-align: center; vertical-align: middle;"></td>');
			}

			const $imgCell = $row.find('.product-img-cell');
			// Mivel beszurunk egy oszlopot az elejére, az indexek eltolódnak:
			const $nameCell = $row.find('td:nth-child(2)');
			const $qtyCell = $row.find('td:nth-child(6)');
			const productLink = $nameCell.find('a[href*="termek_id="]').attr('href');

			if (productLink) {
				// Sor kijelölése a vizsgálat idejére
				$row.css('background-color', PALE_YELLOW);

				const fullUrl = window.location.origin + window.location.pathname + productLink;

				GM_xmlhttpRequest({
					method: "GET",
					url: fullUrl,
					onload: function(response) {
						try {
							const html = response.responseText;
							const $doc = $($.parseHTML(html));

							// 1. Kép kezelése
							const $remoteSwipebox = $doc.find('a.swipebox');
							if ($remoteSwipebox.length > 0 && $imgCell.find('img').length === 0) {
								const largeImgUrl = $remoteSwipebox.attr('href');
								const thumbImgUrl = $remoteSwipebox.find('img').attr('src');

								const $imgHtml = $('<a/>', {
									href: largeImgUrl,
									class: 'swipebox',
									html: $('<img/>', {
										src: thumbImgUrl,
										style: 'height: 40px; border-radius: 4px; border: 1px solid #ddd;'
									})
								});
								$imgCell.append($imgHtml);
							}

							// 2. Vevői rendelés kezelése
							const $orderSpan = $doc.find('a[href*="rendelesek"]:contains("Vevői rendelés")')
							.next('.row')
							.find('.progress-bar.bg-red span');

							if ($orderSpan.length > 0) {
								const orderText = $orderSpan.text().trim();
								if (orderText && orderText !== "" && $qtyCell.find('.order-info').length === 0) {
									$qtyCell.append(' / <b class="order-info" style="color: red;">' + orderText + '</b>');
								}
							}
						} finally {
							// Sor színezésének eltávolítása
							$row.css('background-color', '');
						}
					},
					onerror: function() {
						$row.css('background-color', '');
					}
				});
			}
		});
	}

	// Indítás
	$(document).ready(function() {
		setTimeout(insertButton, 1000);
	});

})();
