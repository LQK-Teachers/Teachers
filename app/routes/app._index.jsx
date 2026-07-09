import { useLoaderData, useFetcher } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  IndexTable,
  Badge,
  Text,
  Button,
  EmptyState,
  BlockStack,
  Banner,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { runGenerationJob } from "../services/generation.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const jobs = await prisma.orderJob.findMany({
    where: { shop: session.shop },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return { jobs };
};

/**
 * Admin action: manually re-run a failed (or any) job from the dashboard.
 * Handy for testing and for recovering from transient AI/Drive failures.
 */
export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const jobId = form.get("jobId");

  const job = await prisma.orderJob.findFirst({
    where: { id: String(jobId), shop: session.shop },
  });
  if (!job) return { ok: false, error: "Job not found" };

  try {
    await runGenerationJob(job);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.message || String(e) };
  }
};

const statusTone = {
  DELIVERED: "success",
  FAILED: "critical",
  GENERATING: "attention",
  PENDING: "info",
};

export default function Index() {
  const { jobs } = useLoaderData();
  const fetcher = useFetcher();
  const busy = fetcher.state !== "idle";

  return (
    <Page title="Workbook Orders" subtitle="Personalized workbook generation log">
      <Layout>
        {fetcher.data?.ok === false && (
          <Layout.Section>
            <Banner tone="critical" title="Re-run failed">
              {fetcher.data.error}
            </Banner>
          </Layout.Section>
        )}
        {fetcher.data?.ok === true && (
          <Layout.Section>
            <Banner tone="success" title="Workbook regenerated and re-sent." />
          </Layout.Section>
        )}
        <Layout.Section>
          <Card padding="0">
            {jobs.length === 0 ? (
              <EmptyState
                heading="No workbook orders yet"
                image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              >
                <p>
                  When a customer buys a workbook and the order is paid, it will
                  appear here with its generation status.
                </p>
              </EmptyState>
            ) : (
              <IndexTable
                itemCount={jobs.length}
                selectable={false}
                headings={[
                  { title: "Order" },
                  { title: "Child" },
                  { title: "Tier" },
                  { title: "Theme / Color" },
                  { title: "Status" },
                  { title: "PDF" },
                  { title: "" },
                ]}
              >
                {jobs.map((job, index) => (
                  <IndexTable.Row id={job.id} key={job.id} position={index}>
                    <IndexTable.Cell>
                      <BlockStack gap="050">
                        <Text as="span" fontWeight="bold">
                          {job.orderName}
                        </Text>
                        <Text as="span" tone="subdued" variant="bodySm">
                          {job.customerEmail}
                        </Text>
                      </BlockStack>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      {job.childName} {job.childAge ? `(age ${job.childAge})` : ""}
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Badge tone={job.tier === "PREMIUM" ? "magic" : undefined}>
                        {job.tier}
                      </Badge>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      {job.favoriteTheme}
                      {job.favoriteColor ? ` · ${job.favoriteColor}` : ""}
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Badge tone={statusTone[job.status]}>{job.status}</Badge>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      {job.driveLink ? (
                        <a href={job.driveLink} target="_blank" rel="noreferrer">
                          Open
                        </a>
                      ) : (
                        "—"
                      )}
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <fetcher.Form method="post">
                        <input type="hidden" name="jobId" value={job.id} />
                        <Button size="slim" submit loading={busy} disabled={busy}>
                          {job.status === "FAILED" ? "Retry" : "Re-send"}
                        </Button>
                      </fetcher.Form>
                    </IndexTable.Cell>
                  </IndexTable.Row>
                ))}
              </IndexTable>
            )}
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
