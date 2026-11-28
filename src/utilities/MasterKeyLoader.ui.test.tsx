// @vitest-environment jsdom

// End-to-end of the upload form in MasterKeyLoader.tsx: a keyfile (the MilleGrilles JSON keyfile or
// a plain .pem bundle), a password, and the key bytes handed to DomainRestore. Decryption now goes
// through WebCrypto instead of the node-forge fork; jsdom 29 provides SubtleCrypto, so the component
// is driven exactly as it runs in the browser.

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MasterKeyLoader, { MasterKeyInformation, MasterKeyFile } from './MasterKeyLoader';
import {
    ENCRYPTED_SHA256_PEM,
    KEY_AND_CERT_PEM,
    MASTER_KEY_PASSWORD,
    MASTER_KEY_SEED_HEX,
    CERTIFICATE_PEM,
    PLAIN_KEY_PEM,
    toHex,
} from './masterKeyTestFixtures';

afterEach(()=>{
    cleanup();
    vi.restoreAllMocks();
});

function renderLoader(onChange: (key: MasterKeyInformation | null)=>void) {
    return render(<MasterKeyLoader onChange={onChange} />);
}

function uploadFile(container: HTMLElement, filename: string, content: string, type: string) {
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).toBeTruthy();
    const file = new File([content], filename, {type});
    // jsdom has no DataTransfer, so assign the file directly and fire the change event React listens to.
    Object.defineProperty(input, 'files', {value: [file], configurable: true});
    fireEvent.change(input);
}

function typePassword(password: string) {
    fireEvent.change(screen.getByPlaceholderText(/master key password/i), {target: {value: password}});
}

function keyfileAsJson(cleChiffree: string): string {
    const keyFile: MasterKeyFile = {idmg: 'DUMMY', racine: {certificat: CERTIFICATE_PEM, cleChiffree}};
    return JSON.stringify(keyFile);
}

describe('MasterKeyLoader', ()=>{

    it('unlocks an encrypted keyfile and hands the 32-byte seed to the caller', async ()=>{
        // The library logs the decryption errors it raises; keep the test output readable.
        vi.spyOn(console, 'error').mockImplementation(()=>{});
        const onChange = vi.fn();
        const { container } = renderLoader(onChange);

        uploadFile(container, 'domain-keyfile.json', keyfileAsJson(ENCRYPTED_SHA256_PEM), 'application/json');
        typePassword(MASTER_KEY_PASSWORD);

        await waitFor(()=>expect(onChange).toHaveBeenCalledTimes(1));
        const [information] = onChange.mock.calls[0] as [MasterKeyInformation];
        expect(information.key).toBeInstanceOf(Uint8Array);
        expect(information.key.length).toBe(32);
        expect(toHex(information.key)).toBe(MASTER_KEY_SEED_HEX);
        expect(information.file.racine.cleChiffree).toBe(ENCRYPTED_SHA256_PEM);

        await waitFor(()=>expect(screen.getByText('The master key is ready.')).toBeInTheDocument());
        expect(screen.queryByPlaceholderText(/master key password/i)).not.toBeInTheDocument();
    });

    it('shows a mismatch when the password is wrong and keeps asking', async ()=>{
        const consoleError = vi.spyOn(console, 'error').mockImplementation(()=>{});
        const onChange = vi.fn();
        const { container } = renderLoader(onChange);

        uploadFile(container, 'domain-keyfile.json', keyfileAsJson(ENCRYPTED_SHA256_PEM), 'application/json');
        typePassword('not-the-password');

        await waitFor(()=>expect(screen.getByText('The key file and password do not match.')).toBeInTheDocument());
        expect(onChange).not.toHaveBeenCalled();
        expect(consoleError).toHaveBeenCalled();

        // Same form, right password: the failure is not sticky.
        typePassword(MASTER_KEY_PASSWORD);
        await waitFor(()=>expect(onChange).toHaveBeenCalledTimes(1));
        expect(toHex((onChange.mock.calls[0] as [MasterKeyInformation])[0].key)).toBe(MASTER_KEY_SEED_HEX);
        expect(screen.getByText('The master key is ready.')).toBeInTheDocument();
    });

    it('accepts a .pem bundle of key + certificate and ignores a password on an unencrypted key', async ()=>{
        const onChange = vi.fn();
        const { container } = renderLoader(onChange);

        uploadFile(container, 'domain-key.pem', KEY_AND_CERT_PEM, 'application/x-pem-file');
        typePassword('unused-but-typed');

        await waitFor(()=>expect(onChange).toHaveBeenCalledTimes(1));
        const [information] = onChange.mock.calls[0] as [MasterKeyInformation];
        expect(toHex(information.key)).toBe(MASTER_KEY_SEED_HEX);
        expect(information.file.racine.cleChiffree).toBe(PLAIN_KEY_PEM);
        expect(information.file.racine.certificat).toBe(CERTIFICATE_PEM);
    });

    it('forgets the key when asked', async ()=>{
        const onChange = vi.fn();
        const { container } = renderLoader(onChange);

        uploadFile(container, 'domain-keyfile.json', keyfileAsJson(ENCRYPTED_SHA256_PEM), 'application/json');
        typePassword(MASTER_KEY_PASSWORD);
        await waitFor(()=>expect(screen.getByText('Forget key')).toBeInTheDocument());

        fireEvent.click(screen.getByText('Forget key'));
        expect(onChange).toHaveBeenLastCalledWith(null);
        await waitFor(()=>expect(screen.getByPlaceholderText(/master key password/i)).toBeInTheDocument());
    });
});
