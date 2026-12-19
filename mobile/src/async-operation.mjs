/** Bound native operations that may never return, always clearing the timer.
 * A timeout ignores late results; it cannot cancel the underlying native request.
 * @template T
 * @param {Promise<T>} operation
 * @param {number} milliseconds
 * @param {string} message
 * @returns {Promise<T>}
 */
export async function withTimeout(operation,milliseconds,message){
 let timer;
 try{return await Promise.race([operation,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),milliseconds)})])}
 finally{clearTimeout(timer)}
}
