import { CommonModule } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import pypiFixture from '../../../testing/fixtures/pypi.json';
import systeminfoFixture from '../../../testing/fixtures/systeminfo.json';
import {
  createMockAppConfigService,
  createMockAuthService,
  createMockStreamService,
  translateTestingModule,
} from '../../../testing/test-helpers';
import { AppConfigService } from '../../common/services/app-config.service';
import { AuthService } from '../../common/services/auth.service';
import { ServerApiService } from '../../common/services/server-api.service';
import { StreamService } from '../../common/services/stream.service';
import { SystemComponent } from './system.component';

describe('SystemComponent', () => {
  let component: SystemComponent;
  let fixture: ComponentFixture<SystemComponent>;

  const mockStream = {
    ...createMockStreamService(),
    connect: jest.fn(),
    disconnect: jest.fn(),
    getSeriesLoad: jest.fn(),
    getSeriesSystemMemory: jest.fn(),
    getSeriesSwap: jest.fn(),
    getSeriesMemory: jest.fn(),
    getSeriesThreads: jest.fn(),
    getSeriesWorkerThreads: jest.fn(),
    getSeriesDisk: jest.fn(),
  };

  const mockServerApi = {
    getSystemStats: () => of(systeminfoFixture),
    getPypiInfo: () => of(pypiFixture),
    getServerBasicinfo: () => of({}),
    getServerinfo: () => of({}),
    shng_serverinfo: {},
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SystemComponent, translateTestingModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: createMockAuthService() },
        { provide: AppConfigService, useValue: createMockAppConfigService() },
        { provide: ServerApiService, useValue: mockServerApi },
        { provide: StreamService, useValue: mockStream },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(SystemComponent, {
        set: {
          imports: [TranslatePipe, CommonModule],
          providers: [{ provide: StreamService, useValue: mockStream }],
          schemas: [NO_ERRORS_SCHEMA],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(SystemComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should populate systeminfo from fixture', () => {
    expect(component.systeminfo().sh_vers).toBe(systeminfoFixture.sh_vers);
    expect(component.systeminfo().node).toBe(systeminfoFixture.node);
  });

  it('should render all addresses with their interface and prefix', () => {
    component.systeminfo.set({
      ...systeminfoFixture,
      addresses: [
        { interface: 'bond0', address: '2a00:6020:4683:d700:9209:d0ff:fe24:219d', prefixlen: 64 },
        { interface: 'bond0', address: 'fd3f:41ee:113:0:9209:d0ff:fe24:219d', prefixlen: 64 },
      ],
    });
    fixture.detectChanges();

    const addresses = fixture.nativeElement.querySelector('.system-addresses') as HTMLElement;
    expect(addresses.textContent).toContain('bond0: 2a00:6020:4683:d700:9209:d0ff:fe24:219d/64');
    expect(addresses.textContent).toContain('bond0: fd3f:41ee:113:0:9209:d0ff:fe24:219d/64');
  });

  it('should fall back to the legacy IP fields when addresses are unavailable', () => {
    const addresses = fixture.nativeElement.querySelector('.system-addresses') as HTMLElement;
    expect(addresses.textContent).toContain('IPv4: 10.0.0.174');
    expect(addresses.textContent).not.toContain('IPv6:');
  });

  // startPypiPoll() drives its first fetch through timer(0, 5000), which
  // schedules via setTimeout even for a 0ms delay - fakeAsync()/tick() need
  // zone.js (unavailable now that the app is zoneless), so these use Jest's
  // own fake timers instead, which patch setTimeout directly and don't care
  // whether zone.js is loaded.
  describe('PyPI tab (fake timers)', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('should populate pypiinfo after switching to PyPI tab', async () => {
      jest.useFakeTimers();
      component.onTabChange('2');
      await jest.advanceTimersByTimeAsync(0);
      expect(component.pypiinfo().length).toBe(pypiFixture.length);
    });

    it('should set loading to false after pypi data arrives', async () => {
      jest.useFakeTimers();
      component.onTabChange('2');
      await jest.advanceTimersByTimeAsync(0);
      expect(component.loading()).toBe(false);
    });

    it('should count plugin requirements correctly from pypi fixture', async () => {
      jest.useFakeTimers();
      component.onTabChange('2');
      await jest.advanceTimersByTimeAsync(0);
      const expected = pypiFixture.filter((p) => p.is_required_for_plugins === true).length;
      expect(component.plugincount()).toBe(expected);
    });
  });
});
