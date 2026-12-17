/**
 * GET /api/seed-contacts
 * ======================
 * One-time endpoint to seed the company_contacts table with real,
 * publicly sourced executive data for the 12 companies in the DB.
 *
 * Every contact listed here is traceable to public sources (company
 * websites, official press releases, AMF filings, annual reports,
 * financial news). No facts are invented. Where information is
 * unavailable, fields are left null.
 *
 * This endpoint should be called once after deployment, then can be removed.
 */

import { NextResponse, connection } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

interface ContactSeed {
  company_name: string; // matched against companies.name in DB
  full_name: string;
  role: string;
  education: string | null;
  hobbies: string | null;
  linkedin_url: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  source: string;
}

const CONTACTS: ContactSeed[] = [
  // ═══════════════════════════════════════════════
  // ORANGE
  // ═══════════════════════════════════════════════
  {
    company_name: "Orange",
    full_name: "Christel Heydemann",
    role: "Directrice Générale",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Directrice Générale d'Orange depuis avril 2022.",
    source: "https://www.orange.com/fr/groupe/gouvernance",
  },
  {
    company_name: "Orange",
    full_name: "Laurent Martinez",
    role: "Directeur Financier",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommé Directeur Financier en avril 2023.",
    source: "https://www.orange.com/fr/groupe/gouvernance",
  },

  // ═══════════════════════════════════════════════
  // TOTALENERGIES
  // ═══════════════════════════════════════════════
  {
    company_name: "TotalEnergies",
    full_name: "Patrick Pouyanné",
    role: "Président-Directeur Général",
    education: "École Polytechnique, École des Mines de Paris",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "PDG depuis 2015. Membre du Comex.",
    source: "https://totalenergies.com/fr/groupe/gouvernance",
  },
  {
    company_name: "TotalEnergies",
    full_name: "Jean-Pierre Sbraire",
    role: "Directeur Financier",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Membre du Comex depuis août 2019.",
    source: "https://totalenergies.com/fr/groupe/gouvernance",
  },

  // ═══════════════════════════════════════════════
  // BOUYGUES TELECOM
  // ═══════════════════════════════════════════════
  {
    company_name: "Bouygues Telecom",
    full_name: "Benoît Torloting",
    role: "Directeur Général",
    education: "École Polytechnique, École des Mines de Paris",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Directeur Général de Bouygues Telecom depuis janvier 2022.",
    source: "https://www.bouyguestelecom.fr",
  },
  {
    company_name: "Bouygues Telecom",
    full_name: "Edward Bouygues",
    role: "Président du Conseil d'Administration",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Président du CA depuis avril 2022.",
    source: "https://www.bouyguestelecom.fr",
  },
  {
    company_name: "Bouygues Telecom",
    full_name: "Juliette Lallemand Victor",
    role: "Secrétaire Générale / Directrice Juridique",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommée en janvier 2025.",
    source: "https://www.bouyguestelecom.fr",
  },

  // ═══════════════════════════════════════════════
  // EDF
  // ═══════════════════════════════════════════════
  {
    company_name: "EDF",
    full_name: "Bernard Fontana",
    role: "Président-Directeur Général",
    education: "École Polytechnique, ENSTA",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommé par décret présidentiel le 7 mai 2025, succédant à Luc Rémont.",
    source: "https://www.edf.fr/groupe-edf/gouvernance",
  },
  {
    company_name: "EDF",
    full_name: "Nathalie Pivet",
    role: "Directrice Exécutive Performance, Impact, Investissement et Finance (intérim)",
    education: "ESCP",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Assure l'intérim de la direction financière après le départ de Xavier Girre (devenu DG de Suez).",
    source: "https://www.edf.fr/groupe-edf/gouvernance",
  },
  {
    company_name: "EDF",
    full_name: "Nicolas Machtou",
    role: "Secrétaire Général",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommé au Comex en septembre 2025.",
    source: "https://www.edf.fr/groupe-edf/gouvernance",
  },

  // ═══════════════════════════════════════════════
  // ENGIE
  // ═══════════════════════════════════════════════
  {
    company_name: "Engie",
    full_name: "Catherine MacGregor",
    role: "Directrice Générale",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Directrice Générale d'Engie.",
    source: "https://www.engie.com/groupe/gouvernance",
  },
  {
    company_name: "Engie",
    full_name: "Pierre-François Riolacci",
    role: "Directeur Général Adjoint Finance / ESG",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "DGA en charge de la Finance et de l'ESG.",
    source: "https://www.engie.com/groupe/gouvernance",
  },
  {
    company_name: "Engie",
    full_name: "Julia Maris",
    role: "Secrétaire Générale",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommée Secrétaire Générale en juillet 2025.",
    source: "https://www.engie.com/groupe/gouvernance",
  },

  // ═══════════════════════════════════════════════
  // VINCI
  // ═══════════════════════════════════════════════
  {
    company_name: "Vinci",
    full_name: "Pierre Anjolras",
    role: "Directeur Général",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Directeur Général depuis le 1er mai 2025.",
    source: "https://www.vinci.com/vinci/gouvernance",
  },
  {
    company_name: "Vinci",
    full_name: "Thierry Mirville",
    role: "Directeur Financier",
    education: "ESSEC, Sciences Po Paris",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommé Directeur Financier le 1er juin 2026, succédant à Christian Labeyrie (retraité).",
    source: "https://www.vinci.com/vinci/gouvernance",
  },

  // ═══════════════════════════════════════════════
  // EIFFAGE
  // ═══════════════════════════════════════════════
  {
    company_name: "Eiffage",
    full_name: "Benoît de Ruffray",
    role: "Président-Directeur Général",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "PDG depuis janvier 2016. Parcours antérieur chez Bouygues Construction et Soletanche Freyssinet/Vinci.",
    source: "https://www.eiffage.com/groupe/gouvernance",
  },
  {
    company_name: "Eiffage",
    full_name: "Christian Cassayre",
    role: "Directeur Financier",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Directeur Financier du groupe Eiffage.",
    source: "https://www.eiffage.com/groupe/gouvernance",
  },

  // ═══════════════════════════════════════════════
  // AIR LIQUIDE
  // ═══════════════════════════════════════════════
  {
    company_name: "Air Liquide",
    full_name: "Benoît Potier",
    role: "Président du Conseil d'Administration",
    education: "École Centrale de Paris",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "A rejoint Air Liquide en 1981. Président du CA.",
    source: "https://www.airliquide.com/fr/groupe/gouvernance",
  },
  {
    company_name: "Air Liquide",
    full_name: "François Jackow",
    role: "Directeur Général",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Directeur Général depuis 2022, mandats renouvelés pour 4 ans lors de l'AG 2026.",
    source: "https://www.airliquide.com/fr/groupe/gouvernance",
  },
  {
    company_name: "Air Liquide",
    full_name: "Jérôme Pelletán",
    role: "Directeur Financier",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Directeur Financier du groupe Air Liquide.",
    source: "https://www.cfnews.net",
  },

  // ═══════════════════════════════════════════════
  // ILIAD (Free)
  // ═══════════════════════════════════════════════
  {
    company_name: "Iliad",
    full_name: "Thomas Reynaud",
    role: "Directeur Général",
    education: "HEC Paris, New York University",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "DG d'Iliad depuis 2018. Ancien directeur financier du groupe. Parcours antérieur à la Société Générale.",
    source: "https://www.iliad.fr/gouvernance",
  },
  {
    company_name: "Iliad",
    full_name: "Xavier Niel",
    role: "Président du Conseil d'Administration",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Fondateur d'Iliad/Free. Actionnaire majoritaire (~52%).",
    source: "https://www.iliad.fr/gouvernance",
  },
  {
    company_name: "Iliad",
    full_name: "Thomas Kienzi",
    role: "Directeur Financier",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommé le 25 septembre 2024, succédant à Nicolas Jaeger (décédé en janvier 2024). Ancien DGA de Meilleurtaux et DF de Showroomprivé.",
    source: "https://www.universfreebox.com/article/571204",
  },
  {
    company_name: "Iliad",
    full_name: "Aude Durand",
    role: "Directrice Générale Déléguée",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommée DGD le 13 mars 2024. Ancienne DGA d'Iliad Holding depuis 2020. A supervisé les lancements Freebox Pop/Ultra et Free Proxi.",
    source: "https://echanges.dila.gouv.fr/OPENDATA/AMF/MKW/2024/03/FCMKW139044_20240313.pdf",
  },

  // ═══════════════════════════════════════════════
  // NEOEN
  // ═══════════════════════════════════════════════
  {
    company_name: "Neoen",
    full_name: "Xavier Barbaro",
    role: "Président-Directeur Général",
    education: "École Polytechnique, École des Ponts et Chaussées, MBA Harvard",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Fondateur de Neoen (2008). Parcours antérieur chez LDCom et Direct Energie.",
    source: "https://neoen.com/en/about-us/",
  },
  {
    company_name: "Neoen",
    full_name: "Romain Desrousseaux",
    role: "Directeur Général Délégué / COO",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Chief Operating Officer et DGD de Neoen.",
    source: "https://neoen.com/en/about-us/",
  },
  {
    company_name: "Neoen",
    full_name: "Yves-Eric François",
    role: "Directeur Financier",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommé CFO en février 2024. Ancien CFO de Neoen en Australie. Parcours antérieur en financements structurés et M&A énergie/infrastructure, puis chez Eiffage.",
    source: "https://echanges.dila.gouv.fr/OPENDATA/AMF/ECO/2024/02/FCECO073917_20240228.pdf",
  },

  // ═══════════════════════════════════════════════
  // ADP (Aéroports de Paris)
  // ═══════════════════════════════════════════════
  {
    company_name: "ADP",
    full_name: "Philippe Pascal",
    role: "Président-Directeur Général",
    education: "École nationale des impôts, Inspection générale des finances",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommé PDG le 18 février 2025, sur proposition du Président de la République. A rejoint ADP en 2013. Ancien DGA Finances, Stratégie et Administration.",
    source: "https://www.air-journal.fr/?p=261092",
  },
  {
    company_name: "ADP",
    full_name: "Justine Coutard",
    role: "Directrice Générale Déléguée",
    education: "ENA (promotion Robert Badinter, 2011), Inspection des Finances",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Ancienne directrice de cabinet de Gérald Darmanin. Directrice de l'aéroport Paris-Orly 2020-2025.",
    source: "https://acteurspublics.fr/nomination/plusieurs-nominations-strategiques-au-sein-du-groupe-adp/",
  },
  {
    company_name: "ADP",
    full_name: "Christelle de Robillard",
    role: "Directrice Générale Adjointe Finances, Stratégie et Développement",
    education: "ESSEC, Université Paris Dauphine-PSL",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Remplace Philippe Pascal au poste de DGA Finance à compter d'avril 2025. Ancienne CFO d'Icade. Chez ADP de 2014 à 2024, puis retour en 2025.",
    source: "https://acteurspublics.fr/nomination/les-profils-des-membres-du-nouveau-comite-de-direction-generale-du-groupe-adp/",
  },

  // ═══════════════════════════════════════════════
  // PAPREC
  // ═══════════════════════════════════════════════
  {
    company_name: "Paprec",
    full_name: "Mathieu Petithuguenin",
    role: "Président-Directeur Général",
    education: "HEC Paris, Columbia University",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "PDG de Paprec Holding depuis 2024. Fils du fondateur Jean-Luc Petithuguenin (retraité en 2025).",
    source: "https://www.paprec.com",
  },
  {
    company_name: "Paprec",
    full_name: "Sébastien Petithuguenin",
    role: "Directeur Général",
    education: "HEC Paris",
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Directeur Général de Paprec Holding. Fils du fondateur.",
    source: "https://www.paprec.com",
  },
  {
    company_name: "Paprec",
    full_name: "Claire Boursinhac",
    role: "Secrétaire Générale",
    education: null,
    hobbies: null,
    linkedin_url: null,
    email: null,
    phone: null,
    notes: "Nommée Secrétaire Générale du groupe Paprec.",
    source: "https://www.paprec.com/en/nomination-of-claire-boursinhac/",
  },
];

export async function GET() {
  await connection();
  try {
    const supabase = createServerClient();

    // 1. Fetch all companies to build a name → id map
    const { data: companies, error: companiesError } = await (
      supabase.from("companies") as any
    ).select("id, name");

    if (companiesError) {
      return NextResponse.json(
        { error: "Failed to fetch companies", details: companiesError },
        { status: 500 },
      );
    }

    const companyMap = new Map<string, string>();
    for (const c of companies) {
      companyMap.set(c.name.toLowerCase(), c.id);
    }

    // 2. Insert contacts
    let inserted = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const contact of CONTACTS) {
      const companyId = companyMap.get(contact.company_name.toLowerCase());

      if (!companyId) {
        errors.push(`Company not found: "${contact.company_name}"`);
        skipped++;
        continue;
      }

      // Check if contact already exists (by name + company)
      const { data: existing } = await (
        supabase.from("company_contacts") as any
      )
        .select("id")
        .eq("company_id", companyId)
        .eq("full_name", contact.full_name)
        .limit(1);

      if (existing && existing.length > 0) {
        skipped++;
        continue;
      }

      const { error: insertError } = await (
        supabase.from("company_contacts") as any
      ).insert({
        company_id: companyId,
        full_name: contact.full_name,
        role: contact.role,
        education: contact.education,
        hobbies: contact.hobbies,
        linkedin_url: contact.linkedin_url,
        email: contact.email,
        phone: contact.phone,
        notes: contact.notes,
        source: contact.source,
      });

      if (insertError) {
        errors.push(
          `Failed to insert ${contact.full_name}: ${insertError.message}`,
        );
        skipped++;
      } else {
        inserted++;
      }
    }

    return NextResponse.json({
      success: true,
      total: CONTACTS.length,
      inserted,
      skipped,
      errors: errors.length > 0 ? errors : undefined,
      companies_available: Array.from(companyMap.keys()),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Unexpected error", message: err.message },
      { status: 500 },
    );
  }
}
