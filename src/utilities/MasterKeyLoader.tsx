import { ChangeEvent, useCallback, useEffect, useState } from "react";
import UploadButton from "../components/UploadButton";
import { certificates } from 'millegrilles.cryptography';

type MasterKeyProps = {
    // children?: React.ReactElement,
    onChange: (key: MasterKeyInformation | null) => void,
    disabled?: boolean,
}

export type MasterKeyInformation = {
    key: Uint8Array,
    file: MasterKeyFile,
}

function MasterKeyLoader(props: MasterKeyProps) {

    let { onChange, disabled } = props;

    let [loaded, setLoaded] = useState(false);

    let onChangeCallback = useCallback((key: MasterKeyInformation | null)=>{
        setLoaded(!!key);
        onChange(key);
    }, [onChange, setLoaded]);

    if(loaded) {
        return <KeyLoaded onChange={onChangeCallback} />;
    }

    return (
        <div className="grid grid-cols-2">
            <LoadKey onChange={onChangeCallback} disabled={disabled} />
        </div>
    );
}

export default MasterKeyLoader;

type LoadKeyProps = {
    onChange: (key: MasterKeyInformation | null) => void,
    disabled?: boolean,
}

function LoadKey(props: LoadKeyProps) {

    let { onChange, disabled } = props;

    let [password, setPassword] = useState('');
    let passwordOnChange = useCallback((e: ChangeEvent<HTMLInputElement>)=>setPassword(e.currentTarget.value), [setPassword]);
    let [encryptedKey, setEncryptedKey] = useState(null as MasterKeyFile | null);
    let [invalid, setInvalid] = useState(false);

    let uploadHandler = useCallback((files: FileList | null)=>{
        if(files) {
            parseFile(files)
                .then(setEncryptedKey)
                .catch(err=>console.error("Error loading encrypted key file", err));
        } else {
            setEncryptedKey(null);
        }
    }, [setEncryptedKey]);

    useEffect(()=>{
        if(!(password && encryptedKey)) return;

        // Decryption is async, so the effect can be re-entered with a newer password or
        // a different key file while the previous attempt is still running: ignore the
        // result of a superseded attempt instead of overwriting it with stale key bytes.
        let superseded = false;

        (async ()=>{
            try {
                // The old `loadEd25519PrivateKey({pemout})` option was never used here, the raw seed is all we need.
                let decryptedKeyBytes = await certificates.loadPrivateKeyEd25519(encryptedKey.racine.cleChiffree, password);
                if(superseded) return;
                setInvalid(false);
                setPassword('');
                setEncryptedKey(null);
                onChange({file: encryptedKey, key: decryptedKeyBytes});
            } catch(err) {
                if(superseded) return;
                console.error("Error decrypting key: ", err);
                setInvalid(true);
            }
        })();

        return ()=>{ superseded = true; };
    }, [password, encryptedKey, setInvalid, onChange, setEncryptedKey, setPassword]);

    return (
        <>
            <input type="text" value={password} onChange={passwordOnChange} placeholder="Master key password, ex: p7Pxu+wrscBTlavrodLZRUAPbqHQge9+KAGuJedhOwU"
                className="text-black" />
            <div>
                <UploadButton id="masterKeyUploadId" onChange={uploadHandler} disabled={disabled} accept='application/json, application/x-pem-file, .pem'
                    className="inline-flex items-center justify-center px-4 py-2 bg-slate-800 border border-slate-700 text-white hover:bg-slate-700 hover:scale-105 active:bg-slate-700 shadow-lg rounded-xl transition-all duration-200 disabled:opacity-50 disabled:scale-100 disabled:pointer-events-none">
                    <p>Upload</p>
                </UploadButton>
            </div>

            <div className="min-h-7">
                {invalid?
                    <p className='text-red-600'>The key file and password do not match.</p>
                :<></>}
            </div>
        </>
    )
}

function KeyLoaded(props: LoadKeyProps) {
    let { onChange } = props;

    let forgetKeyHandler = useCallback(()=>onChange(null), [onChange]);

    return (
        <div className='pb-4'>
            <p className='text-green-400 font-bold'>The master key is ready.</p>
            <button onClick={forgetKeyHandler}
                className='inline-flex items-center justify-center px-4 py-2 bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 hover:scale-105 active:bg-slate-700 shadow-lg rounded-xl transition-all duration-200 disabled:opacity-50 disabled:scale-100 disabled:pointer-events-none'>
                Forget key
            </button>
        </div>
    )
}


export type MasterKey = {
    secret: Uint8Array,
    encryptedKey?: string | null,
    password?: string | null,
}

export type MasterKeyFile = {
    idmg: string,
    racine: {
        certificat: string,
        cleChiffree: string,
    }
}

async function parseFile(acceptedFiles: FileList): Promise<MasterKeyFile> {
    if(acceptedFiles.length !== 1) {
        throw new Error("Expecting a single uploaded file");
    }

    let file = acceptedFiles[0];
    const acceptedFileTypes = ['application/json', 'application/x-pem-file']
    if( ! acceptedFileTypes.includes(file.type) && !file.name.toLocaleLowerCase().endsWith('.pem') ) {
        throw new Error(`Expecting a json/pem file, received: ${file.type}`);
    }

    let reader = new FileReader();
    let content = await new Promise((resolve, reject)=>{
        reader.onload = () => {
            let result = reader.result;
            if(!result) throw new Error("No content read");
            if(typeof(result) === 'string') throw new Error("Expecting Uint8Array instead of string");
            let resultString = new TextDecoder().decode(result);
            resolve(resultString);
        };
        reader.onerror = err => {
            reject(err);
        };
        reader.readAsArrayBuffer(file);
    }) as string;

    // Parse the json file content
    try {
        const key = JSON.parse(content);
        return key;
    } catch(err) {
        // Try to parse the file as PEM with private key and certificate
        try {
            console.debug("Not json, trying to load as PEM:\n", content);
            const {key, chain} = certificates.splitKeyCertPem(content);
            const certificat = chain.join("\n");
            console.debug("Parsed PEM: \n%O\n%O\nCHAIN:\n%O", key, certificat, chain);
            const parsedKey = {
                idmg: "DUMMY",
                racine: {certificat, cleChiffree: key},
            } as MasterKeyFile;
            console.debug("Parsed key: ", parsedKey);
            return(parsedKey);
        } catch(err2) {
            throw err;  // Re-throw original error
        }
    }
}
