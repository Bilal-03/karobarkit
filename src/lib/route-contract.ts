export interface ToolPageRouteContract {
  slug: string;
  h1: string;
  title: string;
  canonicalPath: string;
}

interface ToolPageContractSource {
  slug: string;
  name: string;
  seo: { title: string };
}

function stripBrandSuffix(title: string) {
  return title.replace(/\s*[|·-]\s*KarobarKit\s*$/i, '').trim();
}

export function getToolPageRouteContract(tool: ToolPageContractSource): ToolPageRouteContract {
  return {
    slug: tool.slug,
    h1: tool.name,
    title: stripBrandSuffix(tool.seo.title),
    canonicalPath: `/tools/${tool.slug}`,
  };
}
