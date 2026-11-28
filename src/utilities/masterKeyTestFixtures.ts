// Throwaway fixtures for the master key loading tests. These are NOT production keys:
// every one of them protects the same 32-byte Ed25519 seed, generated with

//   openssl genpkey -algorithm ED25519 -out plain.pem
//   openssl pkey -in plain.pem -pubout -out pub.pem
//   openssl pkcs8 -topk8 -in plain.pem -out enc_sha256.pem -passout pass:test-pass-123
//   openssl pkcs8 -topk8 -in plain.pem -out enc_sha512.pem -passout pass:test-pass-123 -v2 aes-256-cbc -v2prf hmacWithSHA512
//   openssl req -x509 -key plain.pem -subj "/CN=millegreste.example.com" -days 400 -out cert.pem
//   openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 | openssl pkcs8 -topk8 -nocrypt -out ec_p256.pem

// The shapes cover what the upload in MasterKeyLoader.tsx has to accept:
//  - PLAIN_KEY_PEM         standard RFC 8410 PKCS#8, unencrypted;
//  - ENCRYPTED_SHA256_PEM  PBES2 / AES-256-CBC / PBKDF2-HMAC-SHA256, the OpenSSL default;
//  - ENCRYPTED_SHA512_PEM  same envelope with HMAC-SHA512, what the old node-forge fork wrote;
//  - FORK_SHAPE_KEY_PEM    non-standard PKCS#8: the RFC 8410 nested OCTET STRING with the public
//                          key appended after the seed. Written by the old @dugrema/node-forge
//                          fork, the loader still has to accept it;
//  - NON_ED25519_KEY_PEM   an EC P-256 key, to prove the loader refuses a non-Ed25519 key.

export const MASTER_KEY_PASSWORD = "test-pass-123";

/** `openssl pkcs8 -nocrypt -in plain.pem -outform DER | tail -c 32` */
export const MASTER_KEY_SEED_HEX = "bb9f8cf878f74ae856a5893d932691abda6300b7909f8423c0b167121ad37c11";

export const PLAIN_KEY_PEM = `-----BEGIN PRIVATE KEY-----
MC4CAQAwBQYDK2VwBCIEILufjPh490roVqWJPZMmkavaYwC3kJ+EI8CxZxIa03wR
-----END PRIVATE KEY-----`;

export const ENCRYPTED_SHA256_PEM = `-----BEGIN ENCRYPTED PRIVATE KEY-----
MIGjMF8GCSqGSIb3DQEFDTBSMDEGCSqGSIb3DQEFDDAkBBAMukhJuLrBElB35EC9
nTEIAgIIADAMBggqhkiG9w0CCQUAMB0GCWCGSAFlAwQBKgQQVXZsOyhIlRXa+aXa
jbTRdARAkrgBkcQgfl30Bov3YKq3VdxonIuNYeM71mjVci+dgF8j3IHkwjQFhcWh
Oi0uT2OUFUTL6iHBaswP02YXpLEMgA==
-----END ENCRYPTED PRIVATE KEY-----`;

export const ENCRYPTED_SHA512_PEM = `-----BEGIN ENCRYPTED PRIVATE KEY-----
MIGjMF8GCSqGSIb3DQEFDTBSMDEGCSqGSIb3DQEFDDAkBBB+dDg6knzaF0S4umOy
kG+tAgIIADAMBggqhkiG9w0CCwUAMB0GCWCGSAFlAwQBKgQQNOonHrG7megXsKIK
YXvEmARAVpuUsogwOyN8WLBOC7WmqZsHd2aqq5kzUeiUvXjqI55nORamKmaGzK/p
URE7xw52H2pMS0B0lKhhB2efgs/pHg==
-----END ENCRYPTED PRIVATE KEY-----`;

export const FORK_SHAPE_KEY_PEM = `-----BEGIN PRIVATE KEY-----
ME4CAQAwBQYDK2VwBEIEILufjPh490roVqWJPZMmkavaYwC3kJ+EI8CxZxIa03wR
t4s81GrxyyBPzJDPoVcA6/NEuh1MWATDqHLAynGcD/U=
-----END PRIVATE KEY-----`;

export const NON_ED25519_KEY_PEM = `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgbgMIeqIDhIW4XUZH
EC5BUwutalk10spCYTxUyl0mHMShRANCAASsMb+13dFwhzL0sj9cF79YSXg6dAeW
VrfQzqvXxfg9KXUxAomzvw3kJzNvodgZ19yKvZ3LF3+fTJ0HbEY8HJGd
-----END PRIVATE KEY-----`;

export const CERTIFICATE_PEM = `-----BEGIN CERTIFICATE-----
MIIBWTCCAQugAwIBAgIUNegqKqKGprDiiljiWApSayXmHaMwBQYDK2VwMCIxIDAe
BgNVBAMMF21pbGxlZ3Jlc3RlLmV4YW1wbGUuY29tMB4XDTI2MTEyODE0MDMyN1oX
DTI4MDEwMjE0MDMyN1owIjEgMB4GA1UEAwwXbWlsbGVncmVzdGUuZXhhbXBsZS5j
b20wKjAFBgMrZXADIQC3izzUavHLIE/MkM+hVwDr80S6HUxYBMOocsDKcZwP9aNT
MFEwHQYDVR0OBBYEFKSR8QeFuhwwmmO2RrYrhJGhxrdSMB8GA1UdIwQYMBaAFKSR
8QeFuhwwmmO2RrYrhJGhxrdSMA8GA1UdEwEB/wQFMAMBAf8wBQYDK2VwA0EAmrVq
XQaY2QSntgAVLlSolV9s2QHSoJLgnWOlYTibS9aciqkIQY6YnSZr5g+z9tGW19Ux
vaniu5JO/M2tN/5TBQ==
-----END CERTIFICATE-----`;

/** Key + certificate concatenated, which is what parseFile splits with certificates.splitKeyCertPem. */
export const KEY_AND_CERT_PEM = PLAIN_KEY_PEM + "\n" + CERTIFICATE_PEM;

export function toHex(bytes: Uint8Array): string {
    return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}
