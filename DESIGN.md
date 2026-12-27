# System projektowy zaproszenia

Baza: Apple Human Interface Guidelines (czytelność, cele dotyku, kontrast, ograniczanie ruchu).
Uzupełnienie: jedna skala odstępów i tokeny (Carbon, Atlassian, Fluent 2), układ telefonu poniżej 600 px (Material 3).
Tokeny są na początku `<style>` w `index.html`. Nowe elementy korzystają tylko z nich.

## Odstępy
Jedna skala: 4, 8, 12, 16, 24, 32, 48, 64 px (`--s1` … `--s8`).

| Gdzie | Wartość |
|---|---|
| Między przyciskami i opcjami | 8 |
| Etykieta a pole | 8 |
| Między pytaniami w formularzu | 24 |
| Margines strony, między kafelkami, wnętrze kafelka | 16 |
| Wnętrze karty | 24 (16 poniżej 360 px) |
| Nagłówek a treść | 16 |
| Między sekcjami | 48 |

## Tekst
Montserrat wszędzie, Grape Nuts wyłącznie w „Iza & Kamil”. Rozmiary w `rem`.

| Rola | Rozmiar | Grubość |
|---|---|---|
| Imiona | do 74 | 400 |
| Cyfry odliczania | 32 | 600 |
| Nagłówek sekcji, „Cześć!”, pożegnanie | 24 | 700 |
| Data, adres, napis nad imionami | 20 | 600 |
| Tekst, pola, opcje | 17 | 400 (etykiety 600) |
| Przyciski, teksty pomocnicze | 15 | 600 / 400 |
| Podpisy odliczania | 13 | 400 |

- Bez dzielenia wyrazów. Jednoliterowe słowa i emotki trzymają się sąsiedniego wyrazu (twarda spacja).
- List powitalny wyjustowany, reszta do lewej.
- Teksty w WIĘCEJ INFO bez kropki na końcu.

## Kształt i dotyk
- Zaokrąglenia: 12 (pola, przyciski), 16 (karty, kafelki), pigułka (opcje, pływający przycisk).
- Każdy element do stuknięcia ma co najmniej 48 px, główne przyciski 56 px.

## Kolor
Każda sekcja ma swój neon: KIEDY fioletowy, GDZIE żółty, WIĘCEJ INFO błękitny, formularz różowy, ŚLUB CYWILNY srebrny.
Najważniejsze informacje są białe, kolor sekcji jest tylko w poświacie. Kontrast tekstu co najmniej 4,5:1.

## Ruch
- Wszystkie ikony się rysują.
- Przy wyłączonych animacjach w telefonie wszystko jest od razu widoczne i nic się nie rusza.

## Ekrany
Projekt powstaje na telefon (320–430 px). Na komputerze to ta sama kolumna na środku.
