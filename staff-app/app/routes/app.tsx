import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Outlet, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";

import { requireStaff } from "../lib/staff.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { who } = await requireStaff(request);

  // eslint-disable-next-line no-undef
  return { apiKey: process.env.SHOPIFY_API_KEY || "", isOwner: who.isOwner };
};

export default function App() {
  const { apiKey, isOwner } = useLoaderData<typeof loader>();

  return (
    <AppProvider apiKey={apiKey}>
      <s-app-nav>
        <s-link href="/app">Today</s-link>
        <s-link href="/app/enquiries">Enquiries</s-link>
        <s-link href="/app/quotes">Quotes</s-link>
        <s-link href="/app/diary">Diary</s-link>
        <s-link href="/app/texts">Texts &amp; alerts</s-link>
        <s-link href="/app/report">Report</s-link>
        {isOwner ? <s-link href="/app/staff">Staff</s-link> : null}
      </s-app-nav>
      <Outlet />
    </AppProvider>
  );
}

// Shopify needs React Router to catch some thrown responses, so that their headers are included in the response.
export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
