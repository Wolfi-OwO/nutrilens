import { LegalPage, LegalSection } from '@/components/layout/legal-page';

// Single source of truth for every fact this page needs. No UID/Firmenbuchnummer and no phone number, because none
// of those exist for this project. Do not invent them. The full address is the one § 5 Abs 1 Z 1 ECG asks for
// (street, house number, postal code, town, country), given by the operator on 2026-11-29.
export const IMPRESSUM = {
    name: 'Phillip Kofler',
    role: 'Software Engineer | Fullstack Developer',
    email: 'KoflerPhillip@outlook.com',
    street: 'Oberrainer Straße 53b',
    city: '9586 Fürnitz, Kärnten, Österreich',
} as const;

export default function ImpressumPage() {
    return (
        <LegalPage
            title="Impressum"
            updated="2026-11-29"
            contentLang="de"
            lede="Offenlegung gemäß § 5 E-Commerce-Gesetz (ECG) und § 25 Mediengesetz (MedienG)."
        >
            <LegalSection id="diensteanbieter" heading="Diensteanbieter">
                <p>
                    {IMPRESSUM.name}
                    <br />
                    {IMPRESSUM.role}
                    <br />
                    {IMPRESSUM.street}
                    <br />
                    {IMPRESSUM.city}
                </p>
                <p>
                    Geschäftstätigkeit: Softwareentwicklung, Webentwicklung und digitale
                    Lösungen — moderne Web-Anwendungen, REST-APIs, Dashboards und
                    Cloud-basierte Systeme.
                </p>
                <p>Für den Inhalt verantwortlich: {IMPRESSUM.name}.</p>
            </LegalSection>

            <LegalSection id="kontakt" heading="Kontakt">
                <p>
                    E-Mail:{' '}
                    <a
                        href={`mailto:${IMPRESSUM.email}`}
                        className="font-medium text-primary-strong hover:underline"
                    >
                        {IMPRESSUM.email}
                    </a>
                </p>
            </LegalSection>

            <LegalSection id="zweck" heading="Zweck des Angebots">
                <p>
                    NutriLens ist eine Anwendung zur Ernährungs- und Kalorienverfolgung: Nutzer
                    protokollieren Mahlzeiten (per Foto-Erkennung, Suche oder Barcode), verwalten
                    einen Ernährungsplan und verfolgen Gewichtsverlauf und Fortschritt.
                </p>
            </LegalSection>

            <LegalSection id="streitbeilegung" heading="Streitbeilegung">
                <p>
                    Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS)
                    bereit, abrufbar unter{' '}
                    <a
                        href="https://ec.europa.eu/consumers/odr/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-primary-strong hover:underline"
                    >
                        ec.europa.eu/consumers/odr
                    </a>
                    . Wir sind weder verpflichtet noch bereit, an einem Streitbeilegungsverfahren
                    vor einer Verbraucherschlichtungsstelle teilzunehmen; unberührt davon bleibt das
                    Recht, sich an die Alternative-Streitbeilegungs-Stellen der Wirtschaft (WKO)
                    oder an die Rundfunk und Telekom Regulierungs-GmbH (RTR) als Schlichtungsstelle
                    für Fragen der Online-Vermittlung zu wenden.
                </p>
            </LegalSection>

            <LegalSection id="haftung" heading="Haftung für Inhalte">
                <p>
                    Die Inhalte dieser Anwendung wurden mit Sorgfalt erstellt. Für die Richtigkeit,
                    Vollständigkeit und Aktualität der Inhalte kann jedoch keine Gewähr übernommen
                    werden. Insbesondere ersetzen die in NutriLens angezeigten Nährwert- und
                    KI-Erkennungsergebnisse keine medizinische oder ernährungswissenschaftliche
                    Beratung — siehe dazu die{' '}
                    <a href="/agb" className="font-medium text-primary-strong hover:underline">
                        Allgemeinen Geschäftsbedingungen
                    </a>
                    .
                </p>
            </LegalSection>
        </LegalPage>
    );
}
