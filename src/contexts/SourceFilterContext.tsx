import { createContext, useContext, useState, type ReactNode } from 'react';

export type DataSource = 'all' | 'who' | 'kaggle';

interface SourceFilterContextType {
    source: DataSource;
    setSource: (s: DataSource) => void;
    /** Returns undefined when 'all', or the string for API calls */
    sourceParam: string | undefined;
}

const SourceFilterContext = createContext<SourceFilterContextType>({
    source: 'all',
    setSource: () => { },
    sourceParam: undefined,
});

export function useSourceFilter() {
    return useContext(SourceFilterContext);
}

export function SourceFilterProvider({ children }: { children: ReactNode }) {
    const [source, setSource] = useState<DataSource>('all');
    const sourceParam = source === 'all' ? undefined : source;

    return (
        <SourceFilterContext.Provider value={{ source, setSource, sourceParam }}>
            {children}
        </SourceFilterContext.Provider>
    );
}
