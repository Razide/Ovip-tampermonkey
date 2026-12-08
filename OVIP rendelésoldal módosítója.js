// ==UserScript==
// @name         OVIP rendelésoldal módosítója
// @namespace    http://tampermonkey.net/
// @version      6.5
// @description  Rendelésszám linkelése, vásárlói csoport kijelzése és XML szépítése.
// @author       Gemini
// @match        https://www.ovip.hu/rendelesek/*
// @grant        none
// ==/UserScript==

(function($) {
	'use strict';

	// --- 1. RENDELÉSSZÁM LINKELÉSE ÉS AZONOSÍTÁSA ---
	function getAndLinkOrderKey() {
		const $headerSpan = $('.bizonylat_fejlec span:first');
		if (!$headerSpan.length) return null;

		const orderNumberText = $headerSpan.text().trim();

		if (!$headerSpan.find('a').length) {
			const parts = orderNumberText.split('-');
			if (parts.length === 2) {
				const orderId = parts[1];
				const $newLink = $('<a></a>', {
					href: `https://shop.unas.hu/admin_order_det.php?key=${orderId}`,
					target: '_blank',
					text: orderNumberText
				}).css({
					'color': 'white',
					'text-decoration': 'none', // Aláhúzás eltávolítva
					'outline': 'none'          // Kattintási keret eltávolítva
				});
				$headerSpan.empty().append($newLink);
			}
		}
		return orderNumberText;
	}

	// --- 2. VÁSÁRLÓI CSOPORT KINYERÉSE (MODAL NÉLKÜL) ---
	function updateCustomerGroupDisplay() {
		const currentKey = getAndLinkOrderKey();
		const $textarea = $('.bs-unasxml-modal-lg .modal-body textarea');
		const $targetDiv = $('#adatok_vasarlo_div');

		if (!currentKey || !$textarea.length || !$targetDiv.length) return;
		if ($targetDiv.find('.xml-customer-group').length) return;

		try {
			const rawXml = $textarea.val();
			if (!rawXml || !rawXml.includes('<?xml')) return;

			const xmlDoc = $.parseXML(rawXml);
			const $fullXml = $(xmlDoc);

			const $targetOrderNode = $fullXml.find('Order').filter(function() {
				return $(this).children('Key').text().trim() === currentKey;
			});

			if ($targetOrderNode.length) {
				const groupName = $targetOrderNode.find('Customer > Group > Name').text().trim();

				if (groupName !== "") {
					const $newP = $('<p></p>', {
						class: 'xml-customer-group',
						text: groupName
					}).css({
						'font-weight': 'bold',
						'color': '#d4af37',
						'margin-top': '2px',
						'margin-bottom': '2px'
					});

					$targetDiv.find('p:first').after($newP);
				}
			}
		} catch (e) {
			console.error("Hiba a csoportnév kinyerésekor:", e);
		}
	}

	// --- 3. XML TRANSZFORMÁCIÓ (CSAK A MODALBAN) ---
	function transformModalContent() {
		const $modalBody = $('.bs-unasxml-modal-lg .modal-body');
		const $textarea = $modalBody.find('textarea');

		if (!$textarea.length || $textarea.data('transformed')) return;

		const rawXml = $textarea.val();
		const currentKey = getAndLinkOrderKey();

		try {
			const xmlDoc = $.parseXML(rawXml);
			const $fullXml = $(xmlDoc);

			const $targetOrderNode = $fullXml.find('Order').filter(function() {
				return $(this).children('Key').text().trim() === currentKey;
			});

			if (!$targetOrderNode.length) return;

			const $isolatedOrder = $($.parseXML($targetOrderNode[0].outerHTML)).find('Order');

			let $htmlContainer = $('<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;"></div>');
			$htmlContainer.append(`<div style="background: #f0f7ff; padding: 10px; margin-bottom: 15px; border-left: 5px solid #007bff;">
			Megjelenített rendelés: <strong>${currentKey}</strong>
			</div>`);

			function traverse($node, depth = 0) {
				$node.children().each(function() {
					const $child = $(this);
					const tagName = this.tagName;
					if ($child.children().length > 0) {
						$htmlContainer.append(`<div style="margin-top: 10px; margin-left: ${depth * 20}px; border-bottom: 1px solid #eee;"><strong>[ ${tagName} ]</strong></div>`);
						traverse($child, depth + 1);
					} else {
						const val = $child.text().trim();
						if (val) {
							$htmlContainer.append(`<div style="margin-left: ${depth * 20}px;">${tagName}: <b>${val}</b></div>`);
						}
					}
				});
			}

			traverse($isolatedOrder);

			const $displayDiv = $('<div></div>', { id: 'human-readable-xml' }).css({
				'width': '100%', 'height': '500px', 'overflow-y': 'auto',
				'border': '1px solid #ccc', 'padding': '15px', 'background': '#fff'
			}).html($htmlContainer);

			const $toggleBtn = $('<button></button>', {
				text: 'Nyers XML / Olvasható nézet váltása',
				class: 'btn btn-xs btn-info'
			}).css('margin-bottom', '10px').on('click', function() {
				$textarea.toggle();
				$displayDiv.toggle();
			});

			$textarea.hide().data('transformed', true).after($displayDiv);
			$modalBody.prepend($toggleBtn);

		} catch (e) {
			console.error("Hiba az XML transzformáció során:", e);
		}
	}

	// --- INDÍTÁS ---
	$(document).ready(function() {
		getAndLinkOrderKey();
		setTimeout(updateCustomerGroupDisplay, 1000);

		$(document).on('shown.bs.modal', '.bs-unasxml-modal-lg', function() {
			transformModalContent();
		});

		const observer = new MutationObserver(function() {
			getAndLinkOrderKey();
			updateCustomerGroupDisplay();
		});
		observer.observe(document.body, { childList: true, subtree: true });
	});

})(window.jQuery);
