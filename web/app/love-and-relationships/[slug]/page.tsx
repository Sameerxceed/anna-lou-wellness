import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getArticleBySlug, getArticles, getArticleCategoryBySlug, getArticlesByCategorySlugPage, getArticleCategories } from '@/lib/cms';
import { ArticleSchema, BreadcrumbSchema } from '@/components/StructuredData';
import EditorialFeed from '@/components/EditorialFeed';
import Pagination from '@/components/Pagination';
import UpsellBlock, { type UpsellItem } from '@/components/UpsellBlock';
import { getStockImage } from '@/data/stock-images';
import Paywall from '@/components/Paywall';
import { previewBody } from '@/lib/article-utils';
import BlocksRenderer from '@/components/BlocksRenderer';
import ShopTheStory from '@/components/ShopTheStory';
import { accentForText } from '@/lib/colours';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

export const revalidate = 300;
export const dynamicParams = true;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const [article, category] = await Promise.all([
    getArticleBySlug(slug),
    getArticleCategoryBySlug(slug, 'love-and-relationships'),
  ]);
  if (article) {
    const title = article.seoTitle || `${article.title} | Love & Relationships`;
    const description = article.seoDescription || article.excerpt || `${article.title}. Anna Lou Wellness.`;
    // Canonical always points to the article's TRUE section home. Because
    // the article routes are decorative (every /section/<slug> renders
    // every matching slug), without this, each path self-canonicalized
    // and Google saw N duplicate copies of each article. Anna flagged
    // this 2 Nov. Fix: use article.category?.section as the authoritative
    // section, falling back to this route's section if the article has
    // no category set.
    const trueSection = article.category?.section || 'love-and-relationships';
    const canonicalPath = `/${trueSection}/${slug}`;
    return {
      title,
      description,
      alternates: { canonical: canonicalPath },
      openGraph: { title, description, type: 'article', url: canonicalPath, images: article.heroImage ? [{ url: article.heroImage }] : undefined },
      twitter: { card: 'summary_large_image', title, description },
    };
  }
  if (category) {
    const title = `${category.name} | Love & Relationships`;
    return {
      title,
      description: category.description || `Stories about ${category.name}.`,
      alternates: { canonical: `/love-and-relationships/${slug}` },
    };
  }
  return { title: 'Not Found' };
}

export default async function ArticlePage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, parseInt(pageParam || '1', 10) || 1);
  const [article, category] = await Promise.all([
    getArticleBySlug(slug),
    getArticleCategoryBySlug(slug, 'love-and-relationships'),
  ]);

  if (!article) {
    if (category) {
      const [categoryPage, allCategories] = await Promise.all([
        getArticlesByCategorySlugPage(slug, { page: currentPage, pageSize: 12 }),
        getArticleCategories('love-and-relationships'),
      ]);
      const categoryArticles = categoryPage.items;
      const feedArticles = categoryArticles.map(a => ({
        slug: a.slug,
        title: a.title,
        category: a.category?.name || category.name,
        categoryColour: a.category?.colour || category.colour,
        date: a.readingTime || '',
        excerpt: a.excerpt || '',
        heroImage: a.heroImage || undefined,
        isFree: a.isFree,
      }));
      const subcategories = allCategories.map(c => ({
        label: c.name,
        href: `/love-and-relationships/${c.slug}`,
      }));
      return (
        <>
          <EditorialFeed
            kicker={`Love & Relationships · ${category.name}`}
            kickerColour={category.colour}
            title={category.name}
            intro={category.description || ''}
            articles={feedArticles}
            sectionHref="/love-and-relationships"
            subcategories={subcategories}
            activeSubcategoryHref={`/love-and-relationships/${slug}`}
            stockCategory="love-and-relationships"
            breadcrumb={{ parentLabel: 'Love & Relationships', parentHref: '/love-and-relationships', currentLabel: category.name }}
            hideKicker
          />
          <Pagination
            basePath={`/love-and-relationships/${slug}`}
            page={categoryPage.page}
            pageCount={categoryPage.pageCount}
            total={categoryPage.total}
            accentColour={category.colour}
          />
        </>
      );
    }
    // No article, no category — real 404, not a soft 200 with a "coming
    // soon" placeholder. The old placeholder generated infinite
    // crawl-but-not-index pages for every typo'd URL across 4 section
    // paths. Anna flagged 2 Nov; same anti-pattern she'd previously hit
    // on the jewellery site.
    notFound();
  }

  const relatedArticles = await getArticles('love-and-relationships');
  const related = relatedArticles.filter(a => a.slug !== slug).slice(0, 3);

  return (
    <>
      <ArticleSchema title={article.title} description={article.seoDescription || article.excerpt} slug={slug} section="love-and-relationships" author={article.author} publishedAt={article.publishedAt} heroImage={article.heroImage} />
      <BreadcrumbSchema items={[{ name: 'Home', href: '/' }, { name: 'Love & Relationships', href: '/love-and-relationships' }, { name: article.title, href: `/love-and-relationships/${slug}` }]} />
      <style dangerouslySetInnerHTML={{ __html: articleStyles }} />
      <article className="article-page">
        <div className="article-inner">
          <nav className="article-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span className="article-breadcrumb-sep">›</span>
            <Link href="/love-and-relationships">Love & Relationships</Link>
          </nav>
          <p className="article-kicker" style={{ color: accentForText(article.category?.colour) }}>
            Love & Relationships
          </p>
          <h1 className="article-title">{article.title}</h1>
          <p className="article-meta">
            By {article.author} &middot; {article.readingTime}
            {!article.isFree && <span className="article-paid-badge">Paid · Subscribers only</span>}
            {article.substackUrl && (
              <>
                {' '}&middot;{' '}
                <a href={article.substackUrl} target="_blank" rel="noopener noreferrer" className="article-substack-link">
                  Read on Substack &rarr;
                </a>
              </>
            )}
          </p>
          <img
            src={article.heroImage || getStockImage('love-and-relationships', slug)}
            alt={article.title}
            className="article-hero-img"
            style={{ objectFit: 'cover' }}
          />
          <div className="article-content">
            <BlocksRenderer content={article.isFree ? article.body : previewBody(article.body)} />
          </div>
          {!article.isFree && <Paywall substackUrl={article.substackUrl} accentColour={article.category?.colour || '#F280AA'} />}

          <ShopTheStory tags={article.shopTags} accentColour={article.category?.colour || '#F280AA'} />

          {related.length > 0 && (
            <div className="article-related">
              <h3 className="article-related-title">More from Love & Relationships</h3>
              <div className="article-related-grid">
                {related.map(r => (
                  <Link key={r.slug} href={`/love-and-relationships/${r.slug}`} className="article-related-card">
                    <div
                      className="article-related-img"
                      style={{
                        backgroundImage: `url('${r.heroImage || getStockImage('love-and-relationships', r.slug)}')`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }}
                    />
                    <p className="article-related-name">{r.title}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="article-newsletter">
            <p className="article-newsletter-kicker" style={{ color: '#F280AA' }}>Reset Letters</p>
            <p className="article-newsletter-text">Stories like this, delivered weekly.</p>
            <Link href="/reset-letters" className="article-newsletter-btn">Join Reset Letters &rarr;</Link>
          </div>
        </div>
      </article>
      <UpsellBlock items={article.upsells as unknown as UpsellItem[]} title="Where next." kicker="Continue exploring" />
    </>
  );
}

const articleStyles = `
.article-page { background:#fff; padding:2rem 3rem 3rem; }
.article-inner { max-width:900px; margin:0 auto; }
.article-breadcrumb { font-family:Mulish,sans-serif; font-size:0.7rem; color:#5D5A52; letter-spacing:0.05em; margin-bottom:1.25rem; text-align:center; }
.article-breadcrumb a { color:#5D5A52; text-decoration:none; transition:color 0.2s; }
.article-breadcrumb a:hover { color:#F280AA; }
.article-breadcrumb-sep { margin:0 0.5rem; color:#c8c4bc; }
.article-kicker { font-family:Mulish,sans-serif; font-weight:500; font-size:0.65rem; letter-spacing:0.18em; text-transform:uppercase; margin-bottom:0.5rem; text-align:center; }
.article-title { font-family:'EB Garamond',Georgia,serif; font-weight:400; font-size:clamp(1.8rem,4vw,2.6rem); color:#231F20; line-height:1.3; margin-bottom:0.8rem; text-align:center; }
.article-meta { font-family:Mulish,sans-serif; font-size:0.72rem; color:#5D5A52; letter-spacing:0.05em; margin-bottom:2rem; text-align:center; }
.article-paid-badge { display:inline-block; margin-left:0.5rem; padding:0.15rem 0.6rem; border-radius:20px; background:#FFE9C4; color:#A05A00; font-weight:600; letter-spacing:0.08em; font-size:0.6rem; text-transform:uppercase; }
.article-substack-link { color:#F280AA; text-decoration:none; border-bottom:1px solid currentColor; padding-bottom:1px; }
.article-substack-link:hover { color:#D85688; }
.article-hero-img { aspect-ratio:16/9; border-radius:6px; margin-bottom:2rem; width:100%; }
.article-content { font-family:'EB Garamond',Georgia,serif; font-size:1.1rem; color:#3D3D3A; line-height:1.9; margin-bottom:2.5rem; }
.article-content p { margin-bottom:1.5rem; }
.article-content a { color:#6E3A5A; text-decoration:underline; text-decoration-thickness:1px; text-underline-offset:3px; }
.article-content a:hover { color:#5A2E4A; text-decoration-thickness:2px; }
.article-content h1, .article-content h2, .article-content h3, .article-content h4 { font-family:'Work Sans','Helvetica Neue',sans-serif; font-weight:400; color:#231F20; margin:2rem 0 1rem; line-height:1.3; }
.article-content h2 { font-size:1.6rem; }
.article-content h3 { font-size:1.3rem; }
.article-content h4 { font-size:1.1rem; }
.article-content strong { font-weight:600; color:#231F20; }
.article-content em { font-style:italic; }
.article-content ul, .article-content ol { padding-left:1.5rem; margin-bottom:1.5rem; }
.article-content li { margin-bottom:0.4rem; }
.article-content blockquote { border-left:3px solid #6E3A5A; padding-left:1.2rem; margin:1.5rem 0; font-style:italic; color:#5A5A54; }
.article-related { border-top:1px solid rgba(0,0,0,0.06); padding-top:2rem; margin-bottom:2rem; }
.article-related-title { font-family:'Work Sans','Helvetica Neue',sans-serif; font-weight:400; font-size:1rem; color:#231F20; margin-bottom:1rem; }
.article-related-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:1rem; }
.article-related-card { text-decoration:none; display:block; }
.article-related-img { aspect-ratio:16/10; border-radius:6px; margin-bottom:0.5rem; }
.article-related-name { font-family:'EB Garamond',Georgia,serif; font-size:0.9rem; color:#231F20; }
.article-newsletter { background:#E9EBF6; border-radius:8px; padding:2rem; text-align:center; }
.article-newsletter-kicker { font-family:Mulish,sans-serif; font-weight:500; font-size:0.6rem; letter-spacing:0.2em; text-transform:uppercase; margin-bottom:0.3rem; }
.article-newsletter-text { font-family:'EB Garamond',Georgia,serif; font-size:1rem; color:#3D3D3A; margin-bottom:1rem; }
.article-newsletter-btn { background:#6E3A5A; color:#fff; font-family:Mulish,sans-serif; font-weight:500; font-size:0.6rem; letter-spacing:0.12em; text-transform:uppercase; padding:0.7rem 1.8rem; border-radius:3px; transition:all 0.3s; display:inline-block; text-decoration:none; border:1px solid #6E3A5A; }
.article-newsletter-btn:hover { background:#5A2E4A; }
@media (max-width:900px) { .article-page { padding:1.5rem 1.2rem 2rem; } .article-related-grid { grid-template-columns:1fr; } }
`;
