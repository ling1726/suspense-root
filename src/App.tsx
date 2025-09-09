import * as React from "react";
import {
  FiberProvider,
  useContextMap,
  type ContextBridge,
  type ContextMap,
} from "its-fine";

export function MainRoot() {
  const [count, setCount] = React.useState(0);

  const valueA = count;
  const valueB = React.useMemo(() => ({ b: count }), [count]);

  React.useEffect(() => {
    setTimeout(() => {
      STORE.setChildren(<SubRootContent />);
    }, 3000);
  })

  return (
    <FiberProvider>
      <ContextA.Provider value={valueA}>
        <ContextB.Provider value={valueB}>
          <MainSubscriber />

          <button
            onClick={() => {
              setCount((v) => v + 1);
            }}
          >
            do parent update
          </button>
          <hr />
          <code>Counter: {count}</code>
          <hr />
        </ContextB.Provider>
      </ContextA.Provider>
    </FiberProvider>
  );
}

export function MainSubscriber() {
  const contextMap = useContextMap();

  STORE.update(contextMap);

  return null;
}

export const SubRootContent = () => {
  const contextA = React.useContext(ContextA);
  const contextB = React.useContext(ContextB);
  return (
    <div>
      <div>Context A: {contextA}</div>
      <div>Context B: {JSON.stringify(contextB)}</div>
    </div>
  );
};

export const SubRoot = () => {
  const children = use(STORE.getChildren());

  return children;
};

export function use<T>(promise: Promise<T>): T {
  switch (promise.status) {
    case "fulfilled":
      return promise.value;
    case "rejected":
      throw promise.reason;
    case "pending":
      throw promise;
    default: {
      promise.status = "pending";

      promise.then(
        (value) => {
          promise.status = "fulfilled";
          promise.value = value;
        },
        (reason) => {
          promise.status = "rejected";
          promise.reason = reason;
        }
      );

      throw promise;
    }
  }
}

export const ContextMapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const contextMapRef = React.useRef<ContextMap | null>(null);
  if (!contextMapRef.current) {
    contextMapRef.current = use(STORE.getContextMap());
  }

  React.useSyncExternalStore(STORE.subscribe, STORE.getSnapshot);

  const ContextBridge = React.useMemo(
    () =>
      function ContextBridge({ children }: { children: React.ReactNode }) {
        return (
          <FiberProvider>
            {Array.from(contextMapRef.current!.entries()).reduceRight(
              (acc, [Context, value]) => {
                return <Context.Provider value={value}>{acc}</Context.Provider>;
              },
              <RenderBreaker>{children}</RenderBreaker>
            )}
          </FiberProvider>
        );
      },
    []
  );

  return <ContextBridge>{children}</ContextBridge>;
};

const createStore = () => {
  let value = 0;
  let resolve: (contextMap: ContextMap) => void = () => null;
  let resolveChildren: (children: React.ReactNode) => void = () => null;
  let childrenPromise: Promise<React.ReactNode> = new Promise<React.ReactNode>(
    (res) => {
      resolveChildren = res;
    }
  );

  let wasResolved = false;
  const contextMapPromise = new Promise<ContextMap>((res) => {
    resolve = res;
  });

  const listeners = new Set<() => void>();

  return {
    setChildren(children: React.ReactNode) {
      resolveChildren(children);
    },
    getChildren(): Promise<React.ReactNode> {
      return childrenPromise;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
    },
    getSnapshot() {
      return value;
    },
    getContextMap(): Promise<ContextMap> {
      return contextMapPromise;
    },
    update(contextMap: ContextMap) {
      if (!wasResolved) {
        wasResolved = true;
        resolve(contextMap);
      }
      value += 1;
      listeners.forEach((listener) => listener());
    },
  };
};

const STORE = createStore();

const RenderBreaker = React.memo(function RenderBreaker({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
});

const ContextA = React.createContext<number>(0);
const ContextB = React.createContext<{ b: number }>({ b: 0 });
