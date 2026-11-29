import { Injectable, OnModuleDestroy } from '@nestjs/common';
import puppeteer, { type Browser } from 'puppeteer';

@Injectable()
export class PuppeteerPdfRendererService implements OnModuleDestroy {
  private browserPromise: Promise<Browser> | null = null;

  async render(html: string): Promise<Buffer> {
    const browser = await this.getBrowser();
    const page = await browser.newPage();

    try {
      await page.setContent(html, { waitUntil: 'load' });
      await page.emulateMediaType('print');

      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
        margin: {
          top: '14mm',
          right: '14mm',
          bottom: '14mm',
          left: '14mm',
        },
      });

      return Buffer.from(pdf);
    } finally {
      await page.close();
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.browserPromise) return;

    try {
      const browser = await this.browserPromise;
      await browser.close();
    } finally {
      this.browserPromise = null;
    }
  }

  private getBrowser(): Promise<Browser> {
    if (!this.browserPromise) {
      this.browserPromise = puppeteer
        .launch({
          headless: true,
          args: ['--no-sandbox', '--disable-setuid-sandbox'],
        })
        .catch((error: unknown) => {
          this.browserPromise = null;
          throw error;
        });
    }

    return this.browserPromise;
  }
}
