import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import useWorkers from "../workers/workers";
import useConnectionStore from "../connectionStore";
import { BackupDomainVersions, FilehostBackupDomainVersions } from "../workers/connection.worker";
import { formatDate } from '../utilities/dateUtils';
import useFilehostStore from '../filehosting/filehostingStore';
import useInstanceStore from '../instances/instanceStore';
import { mapInstancesById } from '../filehosting/FileHosting';

function DomainBackupVersions(props: {back: string}) {

    let backUrl = props.back;
    let { domainName } = useParams();
    let [list, setList] = useState(null as FilehostBackupDomainVersions[] | null);
    let [error, setError] = useState(false);
    let [currentVersion, setCurrentVersion] = useState('');

    let workers = useWorkers();
    let ready = useConnectionStore(state=>state.connectionAuthenticated);
    const setFilehosts = useFilehostStore(state => state.setFilehosts);

    // Load filehost list to resolve labels
    useEffect(()=>{
        if(!ready) return;
        if(!workers) throw new Error("Workers not initialized");
        workers.connection.getFilehostList()
            .then(response=>{
                if(response.ok) {
                    setFilehosts(response.list);
                } else {
                    console.error("Error loading filehosts: ", response.err);
                }
            })
            .catch(err=>console.error("Error loading filehosts", err));
    }, [ready, workers, setFilehosts]);

    useEffect(()=>{
        if(!workers || !ready || !domainName) return;
        workers.connection.getDomainVersionsBackupInformation(domainName)
            .then(response=>{
                console.debug("Domain versions", response);
                if(response.ok) {
                    setList(response.list);
                } else {
                    console.error("Error loading domain list: ", response.err);
                    setList(null);
                    setError(true);
                }
            })
            .catch(err=>{
                console.error("Error loading domain backup versions", err);
                setError(true);
            });

        workers.connection.getDomainBackupVersions()
            .then(response=>{
                console.debug("Domain backup versions", response);
                if(response.ok) {
                    let domain = response.domains.filter(item=>item.domain===domainName).pop();
                    setCurrentVersion(domain?.version || '');
                }
            })
            .catch(err=>console.error("Error getting domain backup versions from CoreTopologie", err));
    }, [workers, ready, domainName, setList, setCurrentVersion, setError]);

    return (
        <div className="space-y-8 pb-12">
            <div className="flex items-center justify-between">
                <Link to={backUrl}
                    className='inline-flex items-center justify-center px-4 py-2 bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 hover:scale-105 active:bg-slate-700 shadow-lg rounded-xl transition-all duration-200'>
                    Back
                </Link>
                <h1 className='text-3xl font-bold text-white'>Backup versions for domain {domainName}</h1>
            </div>

            <section className='bg-slate-800/50 border border-slate-700 p-6 rounded-2xl shadow-xl'>
                <h2 className='text-lg font-bold text-slate-300 mb-4 border-b border-slate-700 pb-2 flex items-center'>
                    <span className='mr-2'>⭐</span> Current version
                </h2>
                <p className="text-slate-400 mb-4">This is the currently used version for this domain.</p>
                <div className="bg-slate-900/50 p-4 rounded-xl flex items-center justify-between">
                    <span className="text-slate-400 font-medium">Version ID</span>
                    <span className="text-white font-mono">{currentVersion ? currentVersion : 'N/A'}</span>
                </div>
            </section>

            <section className='bg-slate-800/50 border border-slate-700 p-6 rounded-2xl shadow-xl'>
                <h2 className='text-lg font-bold text-slate-300 mb-4 border-b border-slate-700 pb-2 flex items-center'>
                    <span className='mr-2'>📦</span> Backup files
                </h2>
                {error ? 
                    <div className="bg-red-900/20 border border-red-700/50 p-4 rounded-xl text-red-400 text-center">
                        Error loading files
                    </div>
                :
                    <>
                        <p className='text-slate-400 mb-6'>Backup versions from each filehost. Version switching is managed via CLI.</p>
                        <Filehosts value={list} current={currentVersion} />
                    </>
                }
            </section>
        </div>
    )
}

export default DomainBackupVersions;

function Filehosts(props: {value: FilehostBackupDomainVersions[] | null, current: string | null}) {
    const filehosts = useFilehostStore(state => state.filehosts);
    const instances = useInstanceStore(state => state.instances);
    const instancesById = useMemo(()=>{
        if(instances) return mapInstancesById(instances);
        return {};
    }, [instances]);

    let { value, current } = props;

    let filehostsElem = useMemo(()=>{
        if(!value) return <div className="text-slate-400">Loading ...</div>;

        let filehostsList = value.map(item=>{
            // Try to find filehost info from the store for a proper label
            const filehostInfo = filehosts?.find(fh => fh.filehost_id === item.filehost_id);
            let label = filehostInfo?.url_external;
            if(!label && filehostInfo?.instance_id) {
                const instanceInfo = instancesById[filehostInfo.instance_id];
                label = instanceInfo?.system_state.host?.hostname;
            }
            if (!label) label = item.filehost_id; // Fallback
            return {...item, label};
        });

        filehostsList.sort((a, b)=>a.label.localeCompare(b.label));

        return filehostsList.map(item=>{
            return (
                <div key={item.filehost_id} className="mb-8 last:mb-0">
                    <div className="flex items-center justify-between mb-3 px-1">
                        <h3 className="text-xl font-bold text-white">{item.label}</h3>
                    </div>
                    <Versions value={item.versions || []} current={current} />
                </div>
            )
        })
    }, [value, current, instancesById, filehosts])

    return (
        <div className="space-y-6">
            {filehostsElem}
        </div>
    )
}

function Versions(props: {value: BackupDomainVersions[] | null, current: string | null}) {

    let { value, current } = props;

    let versionElems = useMemo(()=>{
        if(!value) return <div className="text-slate-400">Loading ...</div>;
        if(value.length === 0) return <div className="text-slate-400">No files available</div>;

        let versions = [...value].map(item=>{
            let label = item.version;
            return {...item, label};
        })

        versions.sort((a, b)=>{
            if(a === b) return 0;
            if(a.transactions !== b.transactions) return b.transactions - a.transactions;
            if(a.start_date !== b.start_date) return a.start_date - b.start_date;
            if(a.end_date !== b.end_date) return b.end_date - a.end_date;
            return a.label.localeCompare(b.label);
        })

        return versions.map(item=>{
            return (
                <tr key={item.version} className="hover:bg-slate-700/30 transition-colors border-b border-slate-700/50 last:border-0">
                    <td className="px-4 py-3">
                        {item.version!==current?
                            <span className="font-medium">{item.version}</span>
                            :
                            <span className="font-bold text-blue-400">{item.version}</span>
                        }
                    </td>
                    <td className="px-4 py-3 text-slate-400">{item.transactions}</td>
                    <td className="px-4 py-3 text-slate-400">
                        {formatDate(item.start_date as any, true)}
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                        {formatDate(item.end_date as any, true)}
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                        {formatDate(item.end_date_concatene as any, true)}
                    </td>
                </tr>
            )
        })
    }, [value, current]);

    return (
        <div className="overflow-x-auto border border-slate-700 rounded-xl">
            <table className="w-full text-left text-sm">
                <thead className="text-xs text-slate-400 uppercase bg-slate-900/50">
                    <tr>
                        <th className="px-4 py-3">Version</th>
                        <th className="px-4 py-3">Count</th>
                        <th className="px-4 py-3">Start</th>
                        <th className="px-4 py-3">End</th>
                        <th className="px-4 py-3">End concatene</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-700">
                    {versionElems}
                </tbody>
            </table>
        </div>
    );
}
