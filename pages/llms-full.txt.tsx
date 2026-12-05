import { GetServerSideProps } from 'next';
import { buildLlmsFullTxt } from '../lib/llms-full';

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  const { allBlogPostsLive, blogPosts } = await import('../lib/blog');
  const live = await allBlogPostsLive();
  res.write(buildLlmsFullTxt(live.filter((p) => !blogPosts.includes(p))));
  res.end();
  return { props: {} };
};

export default function LlmsFullTxt() {
  return null;
}
