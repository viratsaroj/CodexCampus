// ================================================================
// CodexCampus — JSON-LD Schema Helpers (SEO + AEO/GEO)
// ================================================================

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';

/** Organization schema — placed in root layout, AEO anchor */
export const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'CodexCampus',
  url: APP_URL,
  logo: `${APP_URL}/logo.png`,
  description:
    'CodexCampus is a campus project knowledge-base platform that allows students and faculty to preserve, explore, and collaborate on college projects across India.',
  foundingDate: '2024',
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer service',
    email: 'codexcampushq@gmail.com',
  },
  sameAs: [
    'https://github.com/codexcampushq',
    'https://linkedin.com/company/codexcampushq',
    'https://x.com/codexcampushq',
    'https://instagram.com/codexcampushq',
    'https://threads.net/@codexcampushq',
  ],
};

/** SoftwareApplication schema — placed on Home page */
export const softwareApplicationSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'CodexCampus',
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Web',
  url: APP_URL,
  description:
    'A living knowledge base for college students to preserve, discover, and collaborate on campus projects. Institutional-email-gated platform.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'INR',
  },
};

/** WebSite schema for sitelinks searchbox eligibility */
export const webSiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'CodexCampus',
  url: APP_URL,
};

/** BreadcrumbList schema helper */
export function breadcrumbSchema(crumbs: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: c.url,
    })),
  };
}

/** BlogPosting schema for individual blog posts */
export function blogPostingSchema(post: {
  title: string;
  description: string;
  publishedAt: string;
  updatedAt?: string;
  author: string;
  image?: string;
  slug: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt ?? post.publishedAt,
    author: {
      '@type': 'Person',
      name: post.author,
      url: `${APP_URL}/about`,
    },
    publisher: {
      '@type': 'Organization',
      name: 'CodexCampus',
      logo: { '@type': 'ImageObject', url: `${APP_URL}/logo.png` },
    },
    image: post.image ? `${APP_URL}${post.image}` : `${APP_URL}/og-default.png`,
    mainEntityOfPage: `${APP_URL}/blog/${post.slug}`,
  };
}

/** FAQPage schema — 10 Q&As for /faq page (AEO) */
export const faqPageSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What is CodexCampus?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'CodexCampus is a campus project knowledge-base platform where students and faculty can preserve their college projects, discover what others have built, and collaborate with teammates. It is institutional-email-gated — only students with recognised college email domains can register.',
      },
    },
    {
      '@type': 'Question',
      name: 'Who can join CodexCampus?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Any student or faculty member with a valid institutional email address (.edu, .edu.in, .ac.in, .ac.uk domains) can join. If your college domain is not yet registered, you can submit a request and the admin will review and approve it.',
      },
    },
    {
      '@type': 'Question',
      name: 'Is CodexCampus free to use?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes. CodexCampus is completely free for students and faculty. There are no subscription fees or hidden charges.',
      },
    },
    {
      '@type': 'Question',
      name: 'How do I add my project to the vault?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'After logging in, navigate to "Add to Vault" from the navbar. Fill in your project title, description, tech stack, known bugs, what works, and optionally a live link or document. Your project is then searchable by all students at your institution.',
      },
    },
    {
      '@type': 'Question',
      name: 'Can I filter projects by tech stack?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes. The Explore Vault page allows you to filter projects by multiple tech stacks (React, Python, Node.js, etc.), project status (Handover Ready, Need Maintainers, Active FYP), department/branch, and graduation year.',
      },
    },
    {
      '@type': 'Question',
      name: 'What is "Handover Ready" status?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Handover Ready means the original developer has fully documented the project and it is ready to be picked up by a new team. The project includes code, known bugs, and what works, making it easy for the next maintainer to continue.',
      },
    },
    {
      '@type': 'Question',
      name: 'How does faculty access work on CodexCampus?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Faculty members sign up using a unique department code issued by their institution. Once registered, faculty can view their department\'s projects, run evaluations, and monitor student activity. Faculty cannot add projects to the vault directly.',
      },
    },
    {
      '@type': 'Question',
      name: 'Can I bookmark projects I like?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes. Any logged-in student can bookmark projects from the Explore Vault page. Saved projects are accessible from your Dashboard under the "Saved Projects" tab.',
      },
    },
    {
      '@type': 'Question',
      name: 'Is my project private or public?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Projects on CodexCampus are visible to all logged-in members of your institution. The platform is not publicly accessible without a valid institutional email login, ensuring your work stays within the campus community.',
      },
    },
    {
      '@type': 'Question',
      name: 'How do I request access for my college?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'If your college domain is not recognised, click "Request Access" on the sign-up screen, fill in your college name and domain, and submit. The CodexCampus admin will review and approve within 24–48 hours. You will receive a confirmation email once approved.',
      },
    },
  ],
};
