import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AboutDialog } from './components/AboutDialog';
import { LoadingView } from './components/Banners';
import { I18nProvider } from './i18n/I18nProvider';

function pngSize(path: string) {
  const bytes = readFileSync(resolve(process.cwd(), path));
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
}

describe('stage 25 visual polish — About, splash and brand assets', () => {
  it('renders a friendly bilingual About screen with version, facts and highlights', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { unmount } = render(
      <I18nProvider initialLang="en">
        <AboutDialog
          info={{
            name: 'Syntaxia Studio',
            version: '5.0.0',
            platform: 'web',
            irVersion: 1,
            projectFormatVersion: 1,
          }}
          onClose={onClose}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole('heading', { name: 'About Syntaxia Studio' })).toBeInTheDocument();
    expect(screen.getByText('5.0.0')).toBeInTheDocument();
    expect(screen.getByText(/Browser preview/)).toBeInTheDocument();
    expect(screen.getByText('100% offline')).toBeInTheDocument();
    expect(screen.getByText('English + فارسی')).toBeInTheDocument();
    expect(screen.getByText(/Nothing is uploaded/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();

    render(
      <I18nProvider initialLang="fa">
        <AboutDialog info={null} onClose={onClose} />
      </I18nProvider>,
    );
    expect(
      screen.getByRole('heading', { name: 'دربارهٔ سینتاکسیا استودیو' }),
    ).toBeInTheDocument();
    expect(screen.getByText('کاملاً آفلاین')).toBeInTheDocument();
  });

  it('shows a branded splash while the app boots', () => {
    render(
      <I18nProvider initialLang="en">
        <LoadingView />
      </I18nProvider>,
    );
    expect(screen.getByText('Syntaxia Studio')).toBeInTheDocument();
    expect(screen.getByText(/Getting your workshop ready/i)).toBeInTheDocument();
    expect(document.querySelector('.splash-view__mark svg')).not.toBeNull();
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('ships refreshed white-and-gold app icons for browser and Windows', () => {
    expect(pngSize('public/icon.png')).toEqual({ width: 512, height: 512 });
    expect(pngSize('src-tauri/icons/32x32.png')).toEqual({ width: 32, height: 32 });
    expect(pngSize('src-tauri/icons/128x128.png')).toEqual({ width: 128, height: 128 });
    expect(pngSize('src-tauri/icons/128x128@2x.png')).toEqual({ width: 256, height: 256 });
    const ico = readFileSync(resolve(process.cwd(), 'src-tauri/icons/icon.ico'));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBeGreaterThanOrEqual(3);
    const source = readFileSync(resolve(process.cwd(), 'public/app-icon.svg'), 'utf8');
    expect(source).toContain('#F2C94C');
    expect(source).toContain('#D4A017');
    expect(source).toContain('#FFFDF7');
  });
});
