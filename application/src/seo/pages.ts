// What a crawler reads before any script runs. The built index.html carries one head for every URL, and Google files a
// page whose first-fetch canonical points at "/" as an alias of the landing page, so each public route gets its own
// title, description, canonical and heading here and static-frontend.ts fills them into the shell it sends.
// Keep this list equal to PUBLIC in application/client/src/components/route-seo.tsx and to public/sitemap.xml.

export const ORIGIN = 'https://nutrilens.woofi-developments.at';

export interface PageMeta {
    title: string;
    description: string;
    heading: string;
    intro: string;
    lang: 'en' | 'de';
}

export const PAGES: Readonly<Record<string, PageMeta>> = {
    '/': {
        title: 'NutriLens: Log meals from a photo, track calories and macros',
        description:
            'Photograph a meal, check the AI estimate and track calories and macros against your diet plan. Location data is removed from meal photos.',
        heading: 'Log a meal from a photo. Stay on your plan.',
        intro: 'NutriLens estimates the food and its nutrition from a picture. You check the numbers and save, and your diet plan shows what is left for the day.',
        lang: 'en',
    },
    // Indexable on purpose: it is the sign-up page a search for the app should be able to land on.
    '/register': {
        title: 'Create a NutriLens account: track meals from a photo',
        description:
            'Sign up for NutriLens to log meals from a photo, check the AI estimate and follow your diet plan.',
        heading: 'Create your NutriLens account',
        intro: 'With an account you can log meals from a photo, keep a diet plan and follow your weight over time.',
        lang: 'en',
    },
    '/about': {
        title: 'About NutriLens: a lean nutrition and weight tracker',
        description:
            'How NutriLens works: photo logging with an AI estimate you check, diet plans, its own food database and privacy by default.',
        heading: 'About NutriLens',
        intro: 'NutriLens is a lean nutrition and weight-tracking app. Built to log meals as fast as possible, without cutting corners on accuracy or privacy.',
        lang: 'en',
    },
    '/impressum': {
        title: 'Impressum | NutriLens',
        description:
            'Impressum von NutriLens: Offenlegung gemäß § 5 E-Commerce-Gesetz (ECG) und § 25 Mediengesetz (MedienG).',
        heading: 'Impressum',
        intro: 'Offenlegung gemäß § 5 E-Commerce-Gesetz (ECG) und § 25 Mediengesetz (MedienG).',
        lang: 'de',
    },
    '/datenschutz': {
        title: 'Datenschutzerklärung | NutriLens',
        description:
            'Welche personenbezogenen Daten NutriLens verarbeitet, wozu, auf welcher Rechtsgrundlage und welche Rechte Sie als betroffene Person haben (Art. 12 bis 14 DSGVO).',
        heading: 'Datenschutzerklärung',
        intro: 'Diese Erklärung beschreibt, welche personenbezogenen Daten NutriLens verarbeitet, wozu, auf welcher Rechtsgrundlage und welche Rechte Sie als betroffene Person haben (Art. 12–14 DSGVO).',
        lang: 'de',
    },
    '/agb': {
        title: 'Allgemeine Geschäftsbedingungen | NutriLens',
        description:
            'Die Bedingungen für die Nutzung von NutriLens, bereitgestellt von Phillip Kofler: Leistungsumfang, Pflichten der Nutzer, Haftung und Kündigung.',
        heading: 'Allgemeine Geschäftsbedingungen',
        intro: 'Diese Bedingungen gelten für die Nutzung von NutriLens, bereitgestellt von Phillip Kofler.',
        lang: 'de',
    },
    '/datenquellen': {
        title: 'Datenquellen und Lizenzen | NutriLens',
        description:
            'Woher NutriLens Nährwerte, Lebensmittelnamen und Supermarkt-Standorte bezieht: jede Quelle, ihre Lizenz und die daraus folgenden Pflichten.',
        heading: 'Datenquellen',
        intro: 'NutriLens zeigt Nährwerte, Lebensmittelnamen und Supermarkt-Standorte aus mehreren Datenbeständen. Diese Seite nennt jede Quelle, unter welcher Lizenz sie steht und welche Pflichten sich daraus ergeben.',
        lang: 'de',
    },
};
