// MasterKeyLoader used to decrypt the uploaded master key with
// `forgePrivateKey.loadEd25519PrivateKey(pem, {password, pemout}).privateKeyBytes`. That namespace
// is gone in millegrilles.cryptography (branch fix20261126) and is replaced by
// `certificates.loadPrivateKeyEd25519(pem, password)`. These tests pin what the component needs
// from that call: the 32-byte Ed25519 seed, for every keyfile shape the upload accepts.

import { certificates } from 'millegrilles.cryptography';
import { describe, expect, it } from 'vitest';
import {
    CERTIFICATE_PEM,
    ENCRYPTED_SHA256_PEM,
    ENCRYPTED_SHA512_PEM,
    FORK_SHAPE_KEY_PEM,
    KEY_AND_CERT_PEM,
    MASTER_KEY_PASSWORD,
    MASTER_KEY_SEED_HEX,
    NON_ED25519_KEY_PEM,
    PLAIN_KEY_PEM,
    toHex,
} from './masterKeyTestFixtures';

const keyfilesThatShouldLoad: Array<{name: string, pem: string}> = [
    {name: 'unencrypted PKCS#8 (openssl genpkey)', pem: PLAIN_KEY_PEM},
    {name: 'PBES2 AES-256-CBC with PBKDF2-HMAC-SHA256 (openssl pkcs8 default)', pem: ENCRYPTED_SHA256_PEM},
    {name: 'PBES2 AES-256-CBC with PBKDF2-HMAC-SHA512 (what the old node-forge fork wrote)', pem: ENCRYPTED_SHA512_PEM},
    {name: 'non-standard PKCS#8 with the public key appended to the seed (old fork)', pem: FORK_SHAPE_KEY_PEM},
];

describe('loadPrivateKeyEd25519, the master key decryption of MasterKeyLoader', () => {

    for(const keyfile of keyfilesThatShouldLoad) {
        it(`returns the 32-byte seed for ${keyfile.name}`, async ()=>{
            const seed = await certificates.loadPrivateKeyEd25519(keyfile.pem, MASTER_KEY_PASSWORD);
            expect(seed).toBeInstanceOf(Uint8Array);
            expect(seed.length).toBe(32);
            expect(toHex(seed)).toBe(MASTER_KEY_SEED_HEX);
        });
    }

    it('rejects a wrong password so the UI can show "key file and password do not match"', async ()=>{
        await expect(certificates.loadPrivateKeyEd25519(ENCRYPTED_SHA256_PEM, 'not-the-password'))
            .rejects.toThrow(/wrong password\?/i);
    });

    it('rejects an encrypted key with no password, instead of silently returning nothing', async ()=>{
        await expect(certificates.loadPrivateKeyEd25519(ENCRYPTED_SHA512_PEM))
            .rejects.toThrow(/a password is required/i);
    });

    it('rejects a key that is not Ed25519', async ()=>{
        await expect(certificates.loadPrivateKeyEd25519(NON_ED25519_KEY_PEM, MASTER_KEY_PASSWORD))
            .rejects.toThrow(/Invalid algorithm OID/i);
    });

    it('tells an encrypted keyfile from a plain one', ()=>{
        expect(certificates.isEncryptedPrivateKeyPem(ENCRYPTED_SHA256_PEM)).toBe(true);
        expect(certificates.isEncryptedPrivateKeyPem(PLAIN_KEY_PEM)).toBe(false);
        expect(certificates.isEncryptedPrivateKeyPem(FORK_SHAPE_KEY_PEM)).toBe(false);
    });
});

describe('splitKeyCertPem, the .pem branch of parseFile', ()=>{
    it('splits a key + certificate bundle into the key and its chain', ()=>{
        const {key, chain} = certificates.splitKeyCertPem(KEY_AND_CERT_PEM);
        expect(key).toBe(PLAIN_KEY_PEM);
        expect(chain).toEqual([CERTIFICATE_PEM]);
    });
});
