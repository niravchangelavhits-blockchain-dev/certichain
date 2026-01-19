./network.sh down && ./network.sh up createChannel -ca -s couchdb

./network.sh deployCCAAS -ccn pharma -ccp ./chaincodeV2 -ccaasdocker true

./network.sh deployCCAAS -ccn certificate-platform -ccp ../certificate-platform/chaincode -ccl go

cat /home/vhits/Downloads/artifacts/fabric-operations-console/fabric-samples/test-network/organizations/peerOrganizations/org2.example.com/users/User1@org2.example.com/msp/signcerts/cert.pem

cat /home/vhits/Downloads/artifacts/fabric-operations-console/fabric-samples/test-network/organizations/peerOrganizations/org1.example.com/users/User1@org1.example.com/msp/signcerts/cert.pem


lsof -ti:3001 | xargs kill -9


i have told you to implement below changes but due to seesion limit it left in between of doing change so what i want you to do is check that all the changes are done or something is left is something is left then complete it

ok so we many thing to change in this project

- we have made for certificate like any degree, event, course but certificate maybe of leagal document also so for that we have make
- we have give 2 option at time of createing certificate/document NFT. transferable NFT or not transferable 
- implement pagination and search filtering tecchnique
- make simple template so when and will always be there no need to upload it manually or some thing if any tempalte user want is not there use can select this template make simple but still good looking template
- at the time of template selection template preview should be there from template preview template should be selected
- NFT transaction history should be displayed 
- certificate/document type selection if the user want an type which is not available in dropdown user can select others and write the type manually
- Remove QR logic
- notice one more thing when backend restart user certficate is not being displayed in user dashboard but in admin dashboard its being shown
- display nft transaction history  like when was this nft create and all the neccessary detail to verify its and legit blockchain transaction
- keep proper track owner transferability from issuer to the reciver now if the reciver is transfering ownership then now reciver will be new owner and display old owner also that from this to this was nft transfer just like nft market place 
- if transfarable nft is there then the other dynamic details like recieptent name all should not be writtein in image but issuer detail should be there
- and why random uniqe identifier like UUIDv4 make some pattern like CERT/DOC-CERT_type/DOC_type-number in some pattent not soo long same with nft tocken id not same but similar kind why to make it soo long
- in verifier we can verify with transaction hash, nft token id and certificate id. and for faster retrival it should use couch db using indexing.


10 ABORTED: failed to endorse transaction, see attached details for more info
Submitting transaction: CreateCertificate
]: Transaction failed: 10 ABORTED: failed to endorse transaction, see attached details for more info
]: 10 ABORTED: failed to endorse transaction, see attached details for more info
EndorseError: 10 ABORTED: failed to endorse transaction, see attached details for more info
    at /home/vhits/hyperledger/fabric-operations-console/fabric-samples/certificate-platform/backend/node_modules/@hyperledger/fabric-gateway/dist/client.js:37:253
    at Object.callback (/home/vhits/hyperledger/fabric-operations-console/fabric-samples/certificate-platform/backend/node_modules/@hyperledger/fabric-gateway/dist/client.js:102:20)
    at Object.onReceiveStatus (/home/vhits/hyperledger/fabric-operations-console/fabric-samples/certificate-platform/backend/node_modules/@grpc/grpc-js/build/src/client.js:193:36)
    at Object.onReceiveStatus (/home/vhits/hyperledger/fabric-operations-console/fabric-samples/certificate-platform/backend/node_modules/@grpc/grpc-js/build/src/client-interceptors.js:367:141)
    at Object.onReceiveStatus (/home/vhits/hyperledger/fabric-operations-console/fabric-samples/certificate-platform/backend/node_modules/@grpc/grpc-js/build/src/client-interceptors.js:327:181)
    at /home/vhits/hyperledger/fabric-operations-console/fabric-samples/certificate-platform/backend/node_modules/@grpc/grpc-js/build/src/resolving-call.js:135:78
    at process.processTicksAndRejections (node:internal/process/task_queues:77:11)
]: ::ffff:127.0.0.1 - - [19/Jan/2026:05:22:59 +0000] "POST /api/certificates HTTP/1.1" 500 1526 "http://localhost:5173/certificates" "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36"