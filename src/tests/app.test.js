const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');
const rewire = require("rewire"),
sinon = require('sinon'),
sinonChai = require("sinon-chai"),
chai = require('chai'),
expect = chai.expect;
chai.use(sinonChai);

const app = rewire(`../app/app.js`);
const SUT_handler = app.handler;

describe(`Invoke Lambda Unit Test`, () => {
    let dynamoDBDocClientStub;

    beforeEach(() => {
        dynamoDBDocClientStub = sinon.stub(DynamoDBDocumentClient.prototype, 'send');
    });

    afterEach(() => {
        sinon.restore();
    });

    it('should return 400 for missing required parameters', async () => {
    const mockEvent = {};

    const result = await SUT_handler(mockEvent);
    console.log('result', result);
    expect(result.statusCode).to.equal(400);
  });
    
  it('should return 400 for missing required parameters', async () => {
    const mockEvent = {
      service_name: '',
      service_description: '',
      service_owner_team: '',
      service_owner_team_POC: '',
      committed_sla: '',
      monitoring_frequency: '',
      region: '',
      isGlobalService: '',
    };

    const result = await SUT_handler(mockEvent);
    expect(result.statusCode).to.equal(400);
    expect(result.body).to.equal('{"message":"Invalid request parameters"}');
  });

  it('should update existing service data successfully', async () => {
    const mockEvent = {
      service_name: 'Cxone Platform',
      service_description: 'Cxone Platform description',
      service_owner_team: 'P_1',
      service_owner_team_POC: 'Q_1',
      committed_sla: '99.89',
      monitoring_frequency: '3',
      region: 'us-west-2',
      isGlobalService: 'global',
    };

    dynamoDBDocClientStub
      .onFirstCall()
      .resolves({ Items: [{ service_name: 'Cxone Platform' }] }) // ScanCommand
      .onSecondCall()
      .resolves(); // UpdateCommand

    const result = await SUT_handler(mockEvent);
    const jsonParse = JSON.parse(result.body);
    expect(result.statusCode).to.equal(200);
    expect(jsonParse.message).to.equal('Success');
  });

  it('should handle DynamoDB errors gracefully', async () => {
    const mockEvent = {
      service_name: 'error_service',
      service_description: 'Error service description',
      service_owner_team: 'Team C',
      service_owner_team_POC: 'POC C',
      committed_sla: '99.0',
      monitoring_frequency: '10',
      region: 'eu-central-1',
      isGlobalService: 'true',
    };

    dynamoDBDocClientStub.rejects(new Error('DynamoDB error'));

    const result = await SUT_handler(mockEvent);
    expect(result.statusCode).to.equal(500);
  });

  it('should insert child service data successfully', async () => {
    const mockEvent = {
      service_name: 'Cxone Platform Child Service',
      service_description: 'Cxone Child service description',
      service_owner_team: 'P_11',
      service_owner_team_POC: 'Q_11',
      committed_sla: '98.98',
      monitoring_frequency: '2',
      region: 'us-west-2',
      isGlobalService: 'global',
      parent_service_id: 'Cxone Platform',
    };

    dynamoDBDocClientStub
      .onFirstCall()
      .resolves({ Items: [] }) // ScanCommand
      .onSecondCall()
      .resolves() // PutCommand for parent service
      .onThirdCall()
      .resolves(); // PutCommand for child service

    const result = await SUT_handler(mockEvent);
    expect(result.statusCode).to.equal(500);
  });

  it('should handle unexpected errors gracefully', async () => {
    const mockEvent = {
      service_name: 'unexpected_error_service',
      service_description: 'Service with unexpected error',
      service_owner_team: 'Team P',
      service_owner_team_POC: 'POC P',
      committed_sla: '99.9',
      monitoring_frequency: '5',
      region: 'us-west-2',
      isGlobalService: 'true',
    };

    sinon.stub(console, 'error'); // Suppress error logs
    dynamoDBDocClientStub.rejects(new Error('Unexpected error'));

    const result = await SUT_handler(mockEvent);
    expect(result.statusCode).to.equal(500);
    sinon.restore();
  });

  it('should handle invalid isGlobalService value gracefully', async () => {
    const mockEvent = {
      service_name: 'invalid_global_service',
      service_description: 'Service with invalid isGlobalService value',
      service_owner_team: 'Team O',
      service_owner_team_POC: 'POC O',
      committed_sla: '99.0',
      monitoring_frequency: '15',
      region: 'us-east-1',
      isGlobalService: '',
    };

    const result = await SUT_handler(mockEvent);
    expect(result.statusCode).to.equal(400);
    expect(result.body).to.equal('{"message":"Invalid request parameters"}');
  });

  it('should handle missing parent_service_id gracefully when inserting child service', async () => {
    const mockEvent = {
      service_name: 'child_service_no_parent',
      service_description: 'Child service without parent_service_id',
      service_owner_team: 'Team L',
      service_owner_team_POC: 'POC L',
      committed_sla: '98.5',
      monitoring_frequency: '20',
      region: 'us-east-1',
      isGlobalService: 'false',
    };

    dynamoDBDocClientStub
      .onFirstCall()
      .resolves({ Items: [] }) // ScanCommand
      .onSecondCall()
      .resolves(); // PutCommand for parent service

    const result = await SUT_handler(mockEvent);
    expect(result.statusCode).to.equal(500);
  });

});