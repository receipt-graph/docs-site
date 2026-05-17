import type {ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';

import styles from './index.module.css';

function HomepageHeader() {
  const {siteConfig} = useDocusaurusContext();
  return (
    <header className={clsx('hero hero--primary', styles.heroBanner)}>
      <div className="container">
        <Heading as="h1" className="hero__title">
          {siteConfig.title}
        </Heading>
        <p className="hero__subtitle">{siteConfig.tagline}</p>
        <div className={styles.buttons}>
          <Link
            className="button button--secondary button--lg"
            to="/workflow">
            Get Started
          </Link>
          <Link
            className="button button--outline button--secondary button--lg"
            to="/provider-and-agent-components">
            Architecture
          </Link>
        </div>
      </div>
    </header>
  );
}

export default function Home(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    <Layout
      title="Verifiable receipts for autonomous payments"
      description="ReceiptGraph packages help providers and agents emit verifiable payment and delivery evidence.">
      <HomepageHeader />
      <main>
        <section className={styles.cards}>
          <article>
            <h2>Provider Middleware</h2>
            <p>
              Install <code>@receipt-graph/provider-middleware</code> in a
              Hono/x402 provider to emit provider-side payment, settlement, and
              delivery evidence.
            </p>
            <Link to="/package-usage#provider-middleware">
              Provider usage
            </Link>
          </article>
          <article>
            <h2>Agent Collector</h2>
            <p>
              Install <code>@receipt-graph/agent-collector</code> in an agent
              client to observe paid calls when the provider has not installed
              ReceiptGraph middleware.
            </p>
            <Link to="/package-usage#agent-collector">
              Agent usage
            </Link>
          </article>
          <article>
            <h2>Trust Model</h2>
            <p>
              ReceiptGraph separates provider-verified, agent-observed,
              chain-only, and corroborated evidence so consumers can reason
              about payment reliability.
            </p>
            <Link to="/trust-levels">Trust levels</Link>
          </article>
        </section>
      </main>
    </Layout>
  );
}
