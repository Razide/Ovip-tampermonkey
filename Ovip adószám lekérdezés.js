// ==UserScript==
// @name         OVIP - Univerzális Cégtár Kitöltő
// @namespace    http://tampermonkey.net/
// @version      1.3
// @description  Cégadatok kitöltése új és meglévő partner esetén is
// @author       Gemini
// @match        https://www.ovip.hu/partnerek/*
// @grant        GM_xmlhttpRequest
// ==/UserScript==

(function() {
	'use strict';

	// 1. A gomb beszúrása - mindkét formban az id="nav_ell_gomb" után tesszük
	// Megvárjuk, amíg a DOM teljesen betöltődik
	function insertButton() {
		if ($('#cegtar_fetch_gomb').length > 0) return; // Ne szúrja be kétszer

		const $baseBtn = $('#nav_ell_gomb');
		if ($baseBtn.length > 0) {
			const cegtarBtn = $('<a id="cegtar_fetch_gomb" class="btn btn-success" style="margin-left:5px; background-color: #28a745; border-color: #28a745; color: white; cursor: pointer;">' +
			'<i class="fa fa-search"></i> Cégtár</a>');
			$baseBtn.after(cegtarBtn);
			bindEvent();
		}
	}

	function bindEvent() {
		$('#cegtar_fetch_gomb').on('click', function(e) {
			e.preventDefault();
			const $btn = $(this);

			if ($btn.hasClass('disabled')) return;

			// 2. Keresési érték kiolvasása (az id="adoszam" mindkét formban közös)
			let searchVal = $('#adoszam').val().trim();

			if (searchVal.length < 3) {
				alert("Kérlek, adj meg egy adószámot vagy nevet!");
				return;
			}

			// Töltés állapot
			const eredetiContent = $btn.html();
			$btn.html('<i class="fa fa-spinner fa-spin"></i> Lekérés...').addClass('disabled').css({'pointer-events': 'none', 'opacity': '0.7'});

			const resetBtn = () => $btn.html(eredetiContent).removeClass('disabled').css({'pointer-events': 'auto', 'opacity': '1'});

			// 3. CSRF Token és Lekérés
			GM_xmlhttpRequest({
				method: "GET",
				url: "https://www.nemzeticegtar.hu/",
				onload: function(getRes) {
					let csrfToken = $(getRes.responseText).find('input[name="csrf_nct_name"]').val();

					GM_xmlhttpRequest({
						method: "POST",
						url: "https://www.nemzeticegtar.hu/nemzeticegtar/lista",
						data: $.param({ "csrf_nct_name": csrfToken, "search": searchVal, "honeypot": "" }),
									  headers: { "Content-Type": "application/x-www-form-urlencoded" },
									  onload: function(postRes) {
										  let resPage = $(postRes.responseText);

										  const getVal = (label) => {
											  let p = resPage.find(`h6:contains("${label}")`).next('p.fw-bold');
											  return p.length ? p.text().trim() : null;
										  };

										  let rNev = getVal("Rövidített név");
										  let tNev = getVal("Teljes név");
										  let finalName = rNev || tNev || "nincs találat";
										  let finalTax = getVal("Adószám");
										  let rawAddr = getVal("székhely") || getVal("Székhely");

										  if (finalName === "nincs találat" || !rawAddr) {
											  $('#nev').val("nincs találat");
										  } else {
											  // Cím szétbontása
											  let irsz = rawAddr.substring(0, 4);
											  let commaPos = rawAddr.indexOf(',');
											  let varos = rawAddr.substring(5, commaPos).trim();
											  let utca = rawAddr.substring(commaPos + 1).trim();

											  // Kitöltés (mivel az ID-k azonosak mindkét formban, ez univerzális)
											  $('#nev').val(finalName);
											  $('#adoszam').val(finalTax);
											  $('#cim_irszam').val(irsz);
											  $('#cim_varos').val(varos);
											  $('#cim_cim').val(utca);
										  }
										  resetBtn();
									  },
									  onerror: () => { alert("Hiba a lekéréskor!"); resetBtn(); }
					});
				},
				onerror: () => { alert("Cégtár nem elérhető!"); resetBtn(); }
			});
		});
	}

	// Futtatás indításkor
	insertButton();

	// Ha az OVIP dinamikusan töltené be a formot (pl. AJAX), ez segít:
	$(document).ajaxComplete(function() {
		insertButton();
	});

})();
