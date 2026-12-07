import GoszipEntry from '@/app/components/GoszipEntry';

export default async function Home({ searchParams }: PageProps<'/'>) {
  const params = await searchParams;
  const initialHasChatParams = Boolean(params.tab || params.room || params.chat);
  return <GoszipEntry initialHasChatParams={initialHasChatParams} />;
}
