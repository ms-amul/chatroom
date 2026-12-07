import type { Metadata } from 'next';
import GoszipEntry from '@/app/components/GoszipEntry';
import { getSiteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from '@/lib/site';

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: '/',
    siteName: SITE_NAME,
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default async function Home({ searchParams }: PageProps<'/'>) {
  const params = await searchParams;
  const initialHasChatParams = Boolean(params.tab || params.room || params.chat);
  const siteUrl = getSiteUrl();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        name: SITE_NAME,
        url: siteUrl,
        description: SITE_DESCRIPTION,
        inLanguage: 'en',
      },
      {
        '@type': 'WebApplication',
        '@id': `${siteUrl}/#app`,
        name: SITE_NAME,
        url: siteUrl,
        description: SITE_DESCRIPTION,
        applicationCategory: 'CommunicationApplication',
        operatingSystem: 'All',
        browserRequirements: 'Requires JavaScript and WebSockets',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [
          'Live community chat rooms and shared Lounge',
          'Real-time direct messaging with online presence',
          'Ephemeral one-time image and audio sharing',
          'Synchronized YouTube watch-along sharing',
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <GoszipEntry initialHasChatParams={initialHasChatParams} />
    </>
  );
}
